import { useState, useEffect, useCallback, useRef } from "react";
import PropTypes from "prop-types";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CheckCircle2, Scale } from "lucide-react";
import { getClassImbalance } from "../../services/FileServices";
import logger from "../../shared/logger";

const SEVERITY_STYLES = {
  balanced: "bg-green-100 text-green-800 border-green-300",
  mild_imbalance: "bg-yellow-100 text-yellow-800 border-yellow-300",
  moderate_imbalance: "bg-orange-100 text-orange-800 border-orange-300",
  severe_imbalance: "bg-red-100 text-red-800 border-red-300",
};

const SEVERITY_LABELS = {
  balanced: "Balanced",
  mild_imbalance: "Mild imbalance",
  moderate_imbalance: "Moderate imbalance",
  severe_imbalance: "Severe imbalance",
};

/**
 * Target class imbalance analysis panel. Lets the user pick a target column
 * and shows class distribution, imbalance metrics, balanced weights, and the
 * backend's training recommendation.
 */
const ClassImbalancePanel = ({ fileId, fields = [] }) => {
  const [targetField, setTargetField] = useState("");
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const requestIdRef = useRef(0);

  const fetchReport = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    if (!fileId || !targetField) {
      setReport(null);
      setError(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await getClassImbalance(fileId, targetField);
      if (requestId !== requestIdRef.current) return;
      setReport(data);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      logger.error("Error fetching class imbalance:", err);
      setReport(null);
      setError(
        err.response?.data?.detail ||
          err.response?.data?.message ||
          err.message ||
          "Failed to compute class imbalance",
      );
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  }, [fileId, targetField]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  // Reset when the dataset changes underneath the panel
  useEffect(() => {
    setTargetField("");
    setReport(null);
    setError(null);
  }, [fileId]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="imbalance-target" className="text-sm font-medium text-gray-700">
          Target column:
        </label>
        <select
          id="imbalance-target"
          value={targetField}
          onChange={(e) => setTargetField(e.target.value)}
          className="px-3 py-2 border rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        >
          <option value="" disabled>
            Choose a target column
          </option>
          {fields.map((field) => (
            <option key={field} value={field}>
              {field}
            </option>
          ))}
        </select>
        {loading && <span className="text-sm text-muted-foreground">Analyzing...</span>}
      </div>

      {!targetField && !loading && (
        <div className="text-center py-6 border border-dashed rounded-lg text-gray-500">
          <Scale className="h-8 w-8 mx-auto text-gray-400 mb-2" />
          <p className="text-sm">Select a target column to analyze its class distribution.</p>
          <p className="text-xs text-gray-400 mt-1">
            Reports imbalance severity, balanced class weights, and a training recommendation.
          </p>
        </div>
      )}

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-red-600 mt-0.5 shrink-0" />
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      {report && !error && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Badge className={SEVERITY_STYLES[report.severity] || ""}>
              {SEVERITY_LABELS[report.severity] || report.severity}
            </Badge>
            <span className="text-sm text-gray-600">
              Imbalance ratio: <strong>{report.imbalance_ratio}:1</strong>
            </span>
            <span className="text-sm text-gray-600">
              {report.num_classes} classes, {report.total_samples} samples
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-gray-500">
                  <th className="p-2 font-medium">Class</th>
                  <th className="p-2 font-medium text-right">Count</th>
                  <th className="p-2 font-medium text-right">Proportion</th>
                  <th className="p-2 font-medium text-right">Balanced weight</th>
                </tr>
              </thead>
              <tbody>
                {(report.classes || []).map((cls) => (
                  <tr key={cls.class_name} className="border-b">
                    <td className="p-2 font-medium">{cls.class_name}</td>
                    <td className="p-2 text-right">{cls.count}</td>
                    <td className="p-2 text-right">{(cls.proportion * 100).toFixed(1)}%</td>
                    <td className="p-2 text-right">{cls.weight}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {report.recommendation && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded-md flex items-start gap-2">
              <CheckCircle2 className="h-4 w-4 text-blue-600 mt-0.5 shrink-0" />
              <p className="text-sm text-blue-900">{report.recommendation}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

ClassImbalancePanel.propTypes = {
  fileId: PropTypes.string,
  fields: PropTypes.arrayOf(PropTypes.string),
};

export default ClassImbalancePanel;
