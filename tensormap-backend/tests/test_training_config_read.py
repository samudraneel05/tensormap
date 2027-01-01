"""Integration tests for GET /model/training-config — reading back a saved configuration."""

import uuid as uuid_pkg

from sqlmodel import Session

from app.models.data import DataFile
from app.models.ml import ModelBasic
from app.models.project import Project

BASE = "/api/v1/model"


def _seed_model(session: Session, name: str = "hydra_model") -> ModelBasic:
    project = Project(name="hydra_proj")
    session.add(project)
    session.commit()
    session.refresh(project)

    data_file = DataFile(
        file_name="d.csv",
        file_type="csv",
        disk_name="d.csv",
        project_id=project.id,
        columns=["feature1", "label"],
    )
    session.add(data_file)
    session.commit()
    session.refresh(data_file)

    model = ModelBasic(model_name=name, file_id=data_file.id, project_id=project.id, model_type=1)
    session.add(model)
    session.commit()
    session.refresh(model)
    return model


def _config_payload(model: ModelBasic) -> dict:
    return {
        "model_name": model.model_name,
        "file_id": str(model.file_id),
        "target_field": "label",
        "training_split": 80,
        "problem_type_id": 1,
        "optimizer": "adam",
        "metric": "accuracy",
        "loss": "sparse_categorical_crossentropy",
        "epochs": 7,
        "batch_size": 16,
        "project_id": str(model.project_id),
    }


def test_get_training_config_roundtrip(client, db_session):
    """Values written through PATCH come back byte-identical through GET."""
    model = _seed_model(db_session)
    payload = _config_payload(model)

    patch_resp = client.patch(f"{BASE}/training-config", json=payload)
    assert patch_resp.status_code == 200, patch_resp.json()

    resp = client.get(
        f"{BASE}/training-config",
        params={"model_name": model.model_name, "project_id": str(model.project_id)},
    )
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["file_id"] == str(model.file_id)
    assert data["target_field"] == "label"
    assert data["problem_type_id"] == 1
    assert data["training_split"] == 80
    assert data["optimizer"] == "adam"
    assert data["metric"] == "accuracy"
    assert data["loss"] == "sparse_categorical_crossentropy"
    assert data["epochs"] == 7
    assert data["batch_size"] == 16


def test_get_training_config_unconfigured_model_returns_nulls(client, db_session):
    """A never-configured model reads back with null fields, not an error."""
    model = _seed_model(db_session, name="bare_model")
    model.file_id = None
    model.model_type = None
    db_session.add(model)
    db_session.commit()

    resp = client.get(f"{BASE}/training-config", params={"model_name": "bare_model"})
    assert resp.status_code == 200
    data = resp.json()["data"]
    assert data["training_split"] is None
    assert data["epochs"] is None
    assert data["optimizer"] is None


def test_get_training_config_unknown_model_404(client, db_session):
    resp = client.get(f"{BASE}/training-config", params={"model_name": "ghost"})
    assert resp.status_code == 404


def test_get_training_config_respects_project_scoping(client, db_session):
    """The same model name in a different project must not be visible."""
    model = _seed_model(db_session)
    resp = client.get(
        f"{BASE}/training-config",
        params={"model_name": model.model_name, "project_id": str(uuid_pkg.uuid4())},
    )
    assert resp.status_code == 404
