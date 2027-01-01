import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach } from "vitest";
import ClassImbalancePanel from "./ClassImbalancePanel";

vi.mock("../../services/FileServices", () => ({
  getClassImbalance: vi.fn(),
}));

import { getClassImbalance } from "../../services/FileServices";

const FIELDS = ["sepal_length", "sepal_width", "species"];

const REPORT = {
  target_field: "species",
  total_samples: 150,
  null_count: 0,
  num_classes: 3,
  imbalance_ratio: 1.0,
  severity: "balanced",
  recommendation: "Class distribution is well-balanced (ratio 1.00:1).",
  classes: [
    { class_name: "setosa", count: 50, proportion: 0.3333, weight: 1.0 },
    { class_name: "versicolor", count: 50, proportion: 0.3333, weight: 1.0 },
    { class_name: "virginica", count: 50, proportion: 0.3333, weight: 1.0 },
  ],
};

describe("ClassImbalancePanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("shows a prompt and does not fetch before a target is chosen", () => {
    render(<ClassImbalancePanel fileId="file-1" fields={FIELDS} />);
    expect(screen.getByText(/Select a target column/)).toBeInTheDocument();
    expect(getClassImbalance).not.toHaveBeenCalled();
  });

  it("fetches and renders the report after a target is selected", async () => {
    const user = userEvent.setup();
    getClassImbalance.mockResolvedValue(REPORT);
    render(<ClassImbalancePanel fileId="file-1" fields={FIELDS} />);

    await user.selectOptions(screen.getByLabelText(/target column/i), "species");

    await waitFor(() => {
      expect(getClassImbalance).toHaveBeenCalledWith("file-1", "species");
    });
    expect(await screen.findByText("Balanced")).toBeInTheDocument();
    expect(screen.getByText("setosa")).toBeInTheDocument();
    expect(screen.getByText(/well-balanced/)).toBeInTheDocument();
    expect(screen.getByText(/3 classes, 150 samples/)).toBeInTheDocument();
  });

  it("surfaces the backend error for an unsuitable target", async () => {
    const user = userEvent.setup();
    getClassImbalance.mockRejectedValue({
      response: {
        data: { detail: "Class imbalance analysis requires a discrete classification target" },
      },
    });
    render(<ClassImbalancePanel fileId="file-1" fields={FIELDS} />);

    await user.selectOptions(screen.getByLabelText(/target column/i), "sepal_length");

    expect(await screen.findByText(/discrete classification target/)).toBeInTheDocument();
  });

  it("resets the selection when the dataset changes", async () => {
    const user = userEvent.setup();
    getClassImbalance.mockResolvedValue(REPORT);
    const { rerender } = render(<ClassImbalancePanel fileId="file-1" fields={FIELDS} />);

    await user.selectOptions(screen.getByLabelText(/target column/i), "species");
    await screen.findByText("Balanced");

    rerender(<ClassImbalancePanel fileId="file-2" fields={FIELDS} />);

    await waitFor(() => {
      expect(screen.getByText(/Select a target column/)).toBeInTheDocument();
    });
  });
});
