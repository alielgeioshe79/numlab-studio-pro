import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Pause, RotateCcw, Trophy, Activity, LineChart, Grid, Sparkles, FileDown, Wand2 } from "lucide-react";

const API = "https://numlab-studio-pro-production.up.railway.app/api";

function FunctionPlot({ curve = [], stepsMap = {}, activeStep = 0, showMethod = "Newton-Raphson", width = 680, height = 340 }) {
  if (!curve.length) {
    return (
      <div className="h-[340px] flex items-center justify-center rounded-xl border border-dashed border-sky-200 bg-sky-50/40 text-slate-400 text-sm">
        Click "Launch Race" to plot f(x), live tangent/secant slopes, and root convergence.
      </div>
    );
  }
  const pad = 42;
  const xs = curve.map(p => p.x);
  const ys = curve.map(p => p.y);
  const xMin = Math.min(...xs), xMax = Math.max(...xs);
  const rawYMin = Math.min(...ys, -1), rawYMax = Math.max(...ys, 1);
  const ySpan = Math.max(rawYMax - rawYMin, 2);
  const yMin = rawYMin - ySpan * 0.1, yMax = rawYMax + ySpan * 0.1;

  const sx = x => pad + ((x - xMin) / (xMax - xMin || 1)) * (width - 2 * pad);
  const sy = y => height - pad - ((y - yMin) / (yMax - yMin || 1)) * (height - 2 * pad);

  const pathD = curve.map((p, i) => `${i === 0 ? "M" : "L"} ${sx(p.x).toFixed(2)} ${sy(p.y).toFixed(2)}`).join(" ");
  const yZero = sy(0);
  const xZero = sx(0);

  const methodSteps = stepsMap[showMethod]?.steps || [];
  const stepObj = methodSteps[Math.min(activeStep, Math.max(0, methodSteps.length - 1))];

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto bg-white rounded-xl border border-sky-100">
      {[0, 0.25, 0.5, 0.75, 1].map(t => {
        const gx = pad + t * (width - 2 * pad);
        const gy = pad + t * (height - 2 * pad);
        return (
          <g key={t}>
            <line x1={gx} y1={pad} x2={gx} y2={height - pad} stroke="#f1f5f9" strokeWidth="1" />
            <line x1={pad} y1={gy} x2={width - pad} y2={gy} stroke="#f1f5f9" strokeWidth="1" />
          </g>
        );
      })}
      {yZero >= pad && yZero <= height - pad && (
        <line x1={pad} y1={yZero} x2={width - pad} y2={yZero} stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="4 4" />
      )}
      {xZero >= pad && xZero <= width - pad && (
        <line x1={xZero} y1={pad} x2={xZero} y2={height - pad} stroke="#94a3b8" strokeWidth="1.5" strokeDasharray="4 4" />
      )}
      <motion.path d={pathD} fill="none" stroke="#0f172a" strokeWidth="2.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, ease: "easeOut" }} />
      {stepObj && showMethod === "Newton-Raphson" && stepObj.prev_x !== undefined && (
        <g>
          <line x1={sx(stepObj.prev_x)} y1={yZero} x2={sx(stepObj.prev_x)} y2={sy(stepObj.prev_fx)} stroke="#38BDF8" strokeWidth="1.5" strokeDasharray="4 3" />
          <line x1={sx(stepObj.prev_x)} y1={sy(stepObj.prev_fx)} x2={sx(stepObj.x)} y2={yZero} stroke="#38BDF8" strokeWidth="2.5" />
          <circle cx={sx(stepObj.prev_x)} cy={sy(stepObj.prev_fx)} r="5" fill="#0284C7" />
          <circle cx={sx(stepObj.x)} cy={yZero} r="6" fill="#38BDF8" stroke="#fff" strokeWidth="2" />
          <text x={sx(stepObj.x) + 8} y={yZero - 10} fontSize="11" fill="#0284C7" fontWeight="bold">slope = {stepObj.slope}</text>
        </g>
      )}
      {stepObj && showMethod === "Secant" && stepObj.x0 !== undefined && (
        <g>
          <line x1={sx(stepObj.x0)} y1={sy(stepObj.f0)} x2={sx(stepObj.x1)} y2={sy(stepObj.f1)} stroke="#0ea5e9" strokeWidth="2.5" />
          <line x1={sx(stepObj.x1)} y1={sy(stepObj.f1)} x2={sx(stepObj.x)} y2={yZero} stroke="#0ea5e9" strokeWidth="2" strokeDasharray="5 3" />
          <circle cx={sx(stepObj.x0)} cy={sy(stepObj.f0)} r="4.5" fill="#0f172a" />
          <circle cx={sx(stepObj.x1)} cy={sy(stepObj.f1)} r="4.5" fill="#0284C7" />
          <circle cx={sx(stepObj.x)} cy={yZero} r="6" fill="#38BDF8" stroke="#fff" strokeWidth="2" />
        </g>
      )}
      {stepObj && showMethod === "Bisection" && stepObj.a !== undefined && (
        <g>
          <rect x={Math.min(sx(stepObj.a), sx(stepObj.b))} y={pad} width={Math.abs(sx(stepObj.b) - sx(stepObj.a))} height={height - 2 * pad} fill="#38BDF8" fillOpacity="0.12" />
          <line x1={sx(stepObj.x)} y1={pad} x2={sx(stepObj.x)} y2={height - pad} stroke="#38BDF8" strokeWidth="2" />
          <circle cx={sx(stepObj.x)} cy={sy(stepObj.fx)} r="6" fill="#38BDF8" stroke="#fff" strokeWidth="2" />
        </g>
      )}
      <text x={pad} y={height - 14} fontSize="11" fill="#64748b">{xMin.toFixed(1)}</text>
      <text x={width - pad - 24} y={height - 14} fontSize="11" fill="#64748b">{xMax.toFixed(1)}</text>
      <text x={10} y={pad + 8} fontSize="11" fill="#64748b">{yMax.toFixed(1)}</text>
      <text x={10} y={height - pad} fontSize="11" fill="#64748b">{yMin.toFixed(1)}</text>
    </svg>
  );
}

function CurveFitPlot({ points = [], regLine = [], lagCurve = [], targetX = null, regY = null, lagY = null, width = 680, height = 340 }) {
  if (!points.length) {
    return (
      <div className="h-[340px] flex items-center justify-center rounded-xl border border-dashed border-sky-200 bg-sky-50/40 text-slate-400 text-sm">
        Click "Analyze & Plot" to compare Regression Slope vs Lagrange Polynomial.
      </div>
    );
  }
  const pad = 42;
  const allX = [...points.map(p => p.x), ...regLine.map(p => p.x)];
  const allY = [...points.map(p => p.y), ...regLine.map(p => p.y)];
  const xMin = Math.min(...allX), xMax = Math.max(...allX);
  const yMin = Math.min(...allY) - 1, yMax = Math.max(...allY) + 1;
  const sx = x => pad + ((x - xMin) / (xMax - xMin || 1)) * (width - 2 * pad);
  const sy = y => height - pad - ((y - yMin) / (yMax - yMin || 1)) * (height - 2 * pad);
  const regPath = regLine.map((p, i) => `${i === 0 ? "M" : "L"} ${sx(p.x).toFixed(2)} ${sy(p.y).toFixed(2)}`).join(" ");
  const lagPath = lagCurve.map((p, i) => `${i === 0 ? "M" : "L"} ${sx(p.x).toFixed(2)} ${sy(p.y).toFixed(2)}`).join(" ");

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto bg-white rounded-xl border border-sky-100">
      {[0, 0.25, 0.5, 0.75, 1].map(t => (
        <g key={t}>
          <line x1={pad + t * (width - 2 * pad)} y1={pad} x2={pad + t * (width - 2 * pad)} y2={height - pad} stroke="#f1f5f9" strokeWidth="1" />
          <line x1={pad} y1={pad + t * (height - 2 * pad)} x2={width - pad} y2={pad + t * (height - 2 * pad)} stroke="#f1f5f9" strokeWidth="1" />
        </g>
      ))}
      <motion.path d={lagPath} fill="none" stroke="#38BDF8" strokeWidth="2.5" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9 }} />
      <motion.path d={regPath} fill="none" stroke="#0f172a" strokeWidth="2" strokeDasharray="6 4" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.7 }} />
      {points.map((p, idx) => <circle key={idx} cx={sx(p.x)} cy={sy(p.y)} r="6" fill="#0284C7" stroke="#fff" strokeWidth="2" />)}
      {targetX !== null && regY !== null && <circle cx={sx(targetX)} cy={sy(regY)} r="6" fill="#0f172a" stroke="#fff" strokeWidth="2" />}
      {targetX !== null && lagY !== null && <circle cx={sx(targetX)} cy={sy(lagY)} r="6" fill="#38BDF8" stroke="#0f172a" strokeWidth="2" />}
    </svg>
  );
}

export default function App() {
  const [tab, setTab] = useState("race");
  const [aiPrompt, setAiPrompt] = useState("Find root of f(x) = x^3 - 4*x - 9 between 2 and 3");
  const [aiMsg, setAiMsg] = useState("");

  const [eq, setEq] = useState("x^3 - x - 2");
  const [a, setA] = useState(1);
  const [b, setB] = useState(2);
  const [x0, setX0] = useState(1.5);
  const [x1, setX1] = useState(2);
  const [raceData, setRaceData] = useState(null);
  const [activeStep, setActiveStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [plotMethod, setPlotMethod] = useState("Newton-Raphson");

  const [matrixText, setMatrixText] = useState("10 -1 2\n-1 11 -1\n2 -1 10");
  const [vecText, setVecText] = useState("6 25 -11");
  const [linIters, setLinIters] = useState(8);
  const [linData, setLinData] = useState(null);

  const [xsText, setXsText] = useState("1, 2, 3, 4");
  const [ysText, setYsText] = useState("2, 3, 5, 4");
  const [targetX, setTargetX] = useState(2.5);
  const [fitData, setFitData] = useState(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const timerRef = useRef(null);

  const maxSteps = raceData ? Math.max(...Object.values(raceData.results).map(r => r.steps?.length || 0), 1) : 0;

  useEffect(() => {
    if (isPlaying && maxSteps > 0) {
      timerRef.current = setInterval(() => {
        setActiveStep(prev => {
          if (prev + 1 >= maxSteps) { setIsPlaying(false); return maxSteps - 1; }
          return prev + 1;
        });
      }, 650);
    }
    return () => clearInterval(timerRef.current);
  }, [isPlaying, maxSteps]);

  async function runAIParse() {
    setLoading(true); setError(""); setAiMsg("");
    try {
      const res = await fetch(`${API}/ai-parse`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: aiPrompt }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      setEq(data.equation); setA(data.a); setB(data.b); setX0(data.x0); setX1(data.x1);
      setAiMsg(data.message);
    } catch (e) { setError(e.message); }
    setLoading(false);
  }

  async function exportPDF() {
    if (!raceData) return;
    setLoading(true); setError("");
    try {
      const res = await fetch(`${API}/export-pdf`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          equation: raceData.equation,
          derivative: raceData.derivative,
          winner: raceData.winner,
          results: raceData.results,
        }),
      });
      if (!res.ok) throw new Error("Failed to generate PDF report.");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", "NumLab_Lab_Report.pdf");
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) { setError(e.message); }
    setLoading(false);
  }

  async function runRace() {
    setLoading(true); setError(""); setIsPlaying(false); setActiveStep(0);
    try {
      const res = await fetch(`${API}/race`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ equation: eq, a: +a, b: +b, x0: +x0, x1: +x1, tol: 1e-5, max_iter: 40 }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      setRaceData(data);
      setIsPlaying(true);
    } catch (e) { setError(e.message); }
    setLoading(false);
  }

  async function runLinear() {
    setLoading(true); setError("");
    try {
      const A = matrixText.trim().split("\n").map(r => r.trim().split(/\s+/).map(Number));
      const bVec = vecText.trim().split(/\s+/).map(Number);
      const res = await fetch(`${API}/linear-system`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ A, b: bVec, iterations: +linIters }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      setLinData(data);
    } catch (e) { setError(e.message); }
    setLoading(false);
  }

  async function runCurveFit() {
    setLoading(true); setError("");
    try {
      const xs = xsText.split(",").map(v => Number(v.trim()));
      const ys = ysText.split(",").map(v => Number(v.trim()));
      const res = await fetch(`${API}/curve-fit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ xs, ys, target_x: +targetX }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail);
      setFitData(data);
    } catch (e) { setError(e.message); }
    setLoading(false);
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800">
      <header className="bg-white/90 backdrop-blur border-b border-sky-100 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#38BDF8] flex items-center justify-center text-white shadow-sm">
              <Sparkles size={20} />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                NumLab <span className="text-[#38BDF8]">Studio Pro</span>
              </h1>
              <p className="text-xs text-slate-500">Full-Stack AI Parser + Live Algorithm Race + PDF Export</p>
            </div>
          </div>

          <nav className="flex bg-sky-50 p-1 rounded-xl border border-sky-100">
            {[
              { id: "race", label: "Algorithm Race", icon: Activity },
              { id: "linear", label: "Jacobi vs Seidel", icon: Grid },
              { id: "fit", label: "Regression & Lagrange", icon: LineChart },
            ].map(t => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  onClick={() => { setTab(t.id); setError(""); }}
                  className={`relative flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${active ? "text-white" : "text-slate-600 hover:text-slate-900"}`}
                >
                  {active && <motion.div layoutId="activeTabPill" className="absolute inset-0 bg-[#38BDF8] rounded-lg shadow-sm" transition={{ type: "spring", stiffness: 380, damping: 30 }} />}
                  <Icon size={15} className="relative z-10" />
                  <span className="relative z-10">{t.label}</span>
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {error && <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">{error}</div>}

        <AnimatePresence mode="wait">
          {tab === "race" && (
            <motion.div key="race" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="space-y-6">
              {/* Smart AI Problem Parser */}
              <div className="bg-gradient-to-r from-sky-50 to-white p-5 rounded-2xl border border-sky-200/80 shadow-sm space-y-2">
                <label className="text-xs font-bold text-[#0284C7] uppercase tracking-wide flex items-center gap-1.5">
                  <Wand2 size={14} /> Smart Equation Assistant (FastAPI Parser)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    value={aiPrompt}
                    onChange={e => setAiPrompt(e.target.value)}
                    placeholder="e.g. Find root of f(x) = x^3 - 4*x - 9 between 2 and 3"
                    className="flex-1 px-3.5 py-2 border border-sky-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#38BDF8]"
                  />
                  <button onClick={runAIParse} disabled={loading} className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-xl transition flex items-center justify-center gap-1.5">
                    <Wand2 size={15} /> Extract Inputs
                  </button>
                </div>
                {aiMsg && <p className="text-xs text-emerald-700 font-medium">{aiMsg}</p>}
              </div>

              {/* Race Controls */}
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-sky-100">
                <div className="grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
                  <div className="md:col-span-2">
                    <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">Function f(x)</label>
                    <input value={eq} onChange={e => setEq(e.target.value)} className="w-full mt-1.5 px-3.5 py-2.5 border border-slate-200 rounded-xl font-mono text-sm focus:outline-none focus:ring-2 focus:ring-[#38BDF8]" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">a / b</label>
                    <div className="flex gap-2 mt-1.5">
                      <input type="number" value={a} onChange={e => setA(e.target.value)} className="w-1/2 px-2.5 py-2.5 border border-slate-200 rounded-xl text-sm font-mono" />
                      <input type="number" value={b} onChange={e => setB(e.target.value)} className="w-1/2 px-2.5 py-2.5 border border-slate-200 rounded-xl text-sm font-mono" />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-500 uppercase tracking-wide">x0 / x1</label>
                    <div className="flex gap-2 mt-1.5">
                      <input type="number" value={x0} onChange={e => setX0(e.target.value)} className="w-1/2 px-2.5 py-2.5 border border-slate-200 rounded-xl text-sm font-mono" />
                      <input type="number" value={x1} onChange={e => setX1(e.target.value)} className="w-1/2 px-2.5 py-2.5 border border-slate-200 rounded-xl text-sm font-mono" />
                    </div>
                  </div>
                  <div className="md:col-span-2 flex gap-2">
                    <button onClick={runRace} disabled={loading} className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-[#38BDF8] hover:bg-sky-500 text-white font-semibold rounded-xl shadow-sm transition">
                      <Play size={16} /> {loading ? "Working..." : "Launch Race"}
                    </button>
                    {raceData && (
                      <>
                        <button onClick={() => setIsPlaying(!isPlaying)} className="px-3.5 py-2.5 bg-sky-50 hover:bg-sky-100 text-[#0284C7] rounded-xl transition">
                          {isPlaying ? <Pause size={16} /> : <Play size={16} />}
                        </button>
                        <button onClick={() => { setIsPlaying(false); setActiveStep(0); }} className="px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition">
                          <RotateCcw size={16} />
                        </button>
                        <button onClick={exportPDF} title="Export Lab Report PDF" className="px-3.5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition flex items-center gap-1.5 text-xs font-semibold">
                          <FileDown size={16} /> PDF
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {raceData && (
                <div className="bg-white p-6 rounded-2xl shadow-sm border border-sky-100 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">Live Algorithm Race</h2>
                      <p className="text-xs text-slate-500 font-mono">f'(x) = {raceData.derivative} | Frame {activeStep + 1} / {maxSteps}</p>
                    </div>
                    {raceData.winner && (
                      <div className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-50 border border-sky-200 text-[#0284C7] text-xs font-bold">
                        <Trophy size={14} /> Fastest: {raceData.winner}
                      </div>
                    )}
                  </div>
                  <div className="space-y-4">
                    {Object.entries(raceData.results).map(([name, info]) => {
                      const total = info.steps?.length || 1;
                      const progress = info.error ? 0 : Math.min(100, ((activeStep + 1) / total) * 100);
                      const isDone = !info.error && activeStep + 1 >= total;
                      const isWinner = raceData.winner === name;
                      return (
                        <div key={name} className="space-y-1.5">
                          <div className="flex justify-between text-sm">
                            <span className="font-semibold text-slate-800 flex items-center gap-2">
                              {name}
                              {isWinner && <span className="text-[11px] bg-[#38BDF8] text-white px-2 py-0.5 rounded-full">Winner</span>}
                            </span>
                            <span className="font-mono text-xs text-slate-500">
                              {info.error ? info.error : `${Math.min(activeStep + 1, total)}/${total} iters • Root: ${info.root}`}
                            </span>
                          </div>
                          <div className="w-full h-3.5 bg-slate-100 rounded-full overflow-hidden">
                            <motion.div className={`h-full rounded-full ${isWinner ? "bg-[#38BDF8]" : isDone ? "bg-slate-800" : "bg-sky-300"}`} animate={{ width: `${progress}%` }} transition={{ duration: 0.45, ease: "easeOut" }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="bg-white p-6 rounded-2xl shadow-sm border border-sky-100 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">Geometry Visualizer (Lines & Slopes)</h2>
                    <p className="text-xs text-slate-500">Watch Newton's tangent slope, Secant line, or Bisection bracket update per iteration</p>
                  </div>
                  <div className="flex gap-2">
                    {["Newton-Raphson", "Secant", "Bisection"].map(m => (
                      <button key={m} onClick={() => setPlotMethod(m)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${plotMethod === m ? "bg-[#38BDF8] text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{m}</button>
                    ))}
                  </div>
                </div>
                <FunctionPlot curve={raceData?.curve || []} stepsMap={raceData?.results || {}} activeStep={activeStep} showMethod={plotMethod} />
              </div>
            </motion.div>
          )}

          {tab === "linear" && (
            <motion.div key="linear" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="space-y-6">
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-sky-100">
                <h2 className="text-lg font-bold mb-4">Jacobi vs Gauss-Seidel Arena</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-semibold text-slate-500 uppercase">Matrix A (row per line)</label>
                    <textarea rows={3} value={matrixText} onChange={e => setMatrixText(e.target.value)} className="w-full mt-1.5 p-3 border border-slate-200 rounded-xl font-mono text-sm focus:ring-2 focus:ring-[#38BDF8] focus:outline-none" />
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-500 uppercase">Vector b</label>
                      <input value={vecText} onChange={e => setVecText(e.target.value)} className="w-full mt-1.5 px-3 py-2.5 border border-slate-200 rounded-xl font-mono text-sm" />
                    </div>
                    <div className="flex gap-3 items-end">
                      <div className="flex-1">
                        <label className="text-xs font-semibold text-slate-500 uppercase">Iterations</label>
                        <input type="number" value={linIters} onChange={e => setLinIters(e.target.value)} className="w-full mt-1.5 px-3 py-2.5 border border-slate-200 rounded-xl font-mono text-sm" />
                      </div>
                      <button onClick={runLinear} disabled={loading} className="px-6 py-2.5 bg-[#38BDF8] hover:bg-sky-500 text-white font-semibold rounded-xl shadow-sm">Compare Live</button>
                    </div>
                  </div>
                </div>
              </div>
              {linData && (
                <div className="bg-white rounded-2xl shadow-sm border border-sky-100 overflow-x-auto">
                  <table className="w-full text-sm text-left">
                    <thead className="bg-sky-50 text-slate-700">
                      <tr><th className="p-3">Iter</th><th className="p-3">Jacobi X</th><th className="p-3">Seidel X (In-Place)</th><th className="p-3">Jacobi Residual</th><th className="p-3">Seidel Residual</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-mono">
                      {linData.history.map((h, i) => (
                        <motion.tr key={h.iter} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}>
                          <td className="p-3 font-bold">{h.iter}</td><td className="p-3">{JSON.stringify(h.jacobi)}</td><td className="p-3 text-[#0284C7] font-semibold">{JSON.stringify(h.seidel)}</td><td className="p-3">{h.jacobi_res}</td><td className="p-3 font-semibold text-emerald-600">{h.seidel_err}</td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </motion.div>
          )}

          {tab === "fit" && (
            <motion.div key="fit" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} className="space-y-6">
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-sky-100">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
                  <div>
                    <label className="text-xs font-semibold text-slate-500 uppercase">X Values</label>
                    <input value={xsText} onChange={e => setXsText(e.target.value)} className="w-full mt-1.5 px-3 py-2.5 border border-slate-200 rounded-xl font-mono text-sm" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-500 uppercase">Y Values</label>
                    <input value={ysText} onChange={e => setYsText(e.target.value)} className="w-full mt-1.5 px-3 py-2.5 border border-slate-200 rounded-xl font-mono text-sm" />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-500 uppercase">Target X</label>
                    <input type="number" value={targetX} onChange={e => setTargetX(e.target.value)} className="w-full mt-1.5 px-3 py-2.5 border border-slate-200 rounded-xl font-mono text-sm" />
                  </div>
                  <button onClick={runCurveFit} disabled={loading} className="py-2.5 bg-[#38BDF8] hover:bg-sky-500 text-white font-semibold rounded-xl shadow-sm">Analyze & Plot</button>
                </div>
              </div>
              <div className="bg-white p-6 rounded-2xl shadow-sm border border-sky-100 space-y-4">
                <div className="flex justify-between items-center">
                  <h2 className="text-lg font-bold">Regression Line vs Lagrange Curve</h2>
                  <div className="flex gap-4 text-xs font-medium">
                    <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-slate-900 inline-block" /> Linear Regression</span>
                    <span className="flex items-center gap-1.5"><span className="w-3 h-0.5 bg-[#38BDF8] inline-block" /> Lagrange Polynomial</span>
                  </div>
                </div>
                <CurveFitPlot points={fitData?.points || []} regLine={fitData?.regression?.line || []} lagCurve={fitData?.lagrange?.curve || []} targetX={fitData ? +targetX : null} regY={fitData?.regression?.target_y ?? null} lagY={fitData?.lagrange?.target_y ?? null} />
              </div>
              {fitData && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-2 text-sm">
                    <h3 className="font-bold text-base">Linear Regression (Best Fit)</h3>
                    <p className="font-mono text-slate-800">y = {fitData.regression.intercept} + ({fitData.regression.slope})x</p>
                    <p>Slope: <span className="font-mono font-bold text-[#0284C7]">{fitData.regression.slope}</span> | R²: <span className="font-mono font-bold">{fitData.regression.r2}</span></p>
                    <p>Predicted y({targetX}): <span className="font-mono font-bold">{fitData.regression.target_y}</span></p>
                  </div>
                  <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-2 text-sm">
                    <h3 className="font-bold text-base">Lagrange Interpolation</h3>
                    <p className="font-mono text-[#0284C7] break-words">P(x) = {fitData.lagrange.polynomial}</p>
                    <p>Interpolated y({targetX}): <span className="font-mono font-bold">{fitData.lagrange.target_y}</span></p>
                  </div>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
