import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import SearchPage from "@/pages/SearchPage";
import PreprocessPage from "@/pages/PreprocessPage";
import ResultsPage from "@/pages/ResultsPage";
import DifferencePage from "@/pages/DifferencePage";
import ComparePage from "@/pages/ComparePage";
import DatabasePage from "@/pages/DatabasePage";
import ReportPage from "@/pages/ReportPage";

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Navigate to="/search" replace />} />
        <Route path="/search" element={<SearchPage />} />
        <Route path="/preprocess" element={<PreprocessPage />} />
        <Route path="/results" element={<ResultsPage />} />
        <Route path="/difference" element={<DifferencePage />} />
        <Route path="/compare" element={<ComparePage />} />
        <Route path="/database" element={<DatabasePage />} />
        <Route path="/report" element={<ReportPage />} />
        <Route path="*" element={<Navigate to="/search" replace />} />
      </Routes>
    </Router>
  );
}
