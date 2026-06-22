import { useState, useEffect } from "react";
import { MeshGradient } from "@paper-design/shaders-react";

const CAT = {
  "ai-news": { label: "AI 资讯", color: "var(--cat-ai-news)" },
  "ai-vc": { label: "AI 投资", color: "var(--cat-ai-vc)" },
  "ai-interviews": { label: "AI 访谈", color: "var(--cat-ai-interviews)" },
  "general": { label: "综合", color: "var(--cat-general)" },
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const catStyle = (cat) => {
  const c = CAT[cat] || CAT.general;
  return { color: c.color, background: `color-mix(in srgb, ${c.color} 16%, white)` };
};
const catLabel = (cat) => (CAT[cat] || CAT.general).label;

const NEW_POOL = [
  { video_id: "yF8", title: "1,000 Tokens Per Second: Diffusion Text Models Go Blazing Fast", channel: "Last Week in AI", category: "ai-news", platform: "youtube" },
  { video_id: "IvH", title: "Do we need a new social app?", channel: "Lenny's Podcast", category: "general", platform: "youtube" },
  { video_id: "QoD", title: "Satya Nadella: Microsoft's Next Ambitions With AI", channel: "No Priors", category: "ai-vc", platform: "youtube" },
  { video_id: "BV1", title: "免费保姆、七年之痒、失去自由，为什么我们恐惧婚姻？", channel: "小透明明TM", category: "general", platform: "bilibili" },
];
const INIT_HISTORY = [
  { video_id: "asC", title: "Re-engineering the Semiconductor Supply Chain with Intel CEO Lip Bu Tan", channel: "No Priors", category: "ai-vc", rating: "Highly Recommended", date: "2026-06-18",
    overview: "No Priors 邀请 Intel CEO Lip-Bu Tan，谈半导体供应链重构与转型。核心论点是组织要建立全新的概念模型，用 AI 做元认知层面的变革。",
    insights: [["代工战略转向", "把外部代工客户当成与内部同等优先级，是文化层面的转变。", "00:05:02"], ["Agentic AI 落地", "agentic AI 会先在芯片设计的 EDA 流程里产生价值。", "00:15:02"]],
    quotes: [["Nine of the 10 companies I invest in, halfway they change their business plan.", "Lip-Bu Tan", "00:30:06"]], advice: [["保持战略弹性", "市场变化极快，计划要随时可调。", "00:30:06"]] },
  { video_id: "kxO", title: "AI Companies Are Running Out of Economy", channel: "Last Week in AI", category: "ai-news", rating: "Informational", date: "2026-06-15",
    overview: "梳理 AI 公司估值与营收增速背离的现象，讨论资本市场对 AI 叙事的耐心是否在变化。",
    insights: [["估值与营收背离", "多家公司估值上行，真实营收没跟上。", "00:11:20"]], quotes: [], advice: [["关注单位经济", "看公司能否不烧钱增长。", "00:25:00"]] },
  { video_id: "RoP", title: "动手学：从零实现 RoPE 旋转位置编码", channel: "李沐", category: "general", rating: "Must Listen", date: "2026-06-14",
    overview: "逐步推导并用代码实现 RoPE，解释它为什么能更优雅地处理相对位置。",
    insights: [["相对位置的优雅表达", "用旋转把相对位置编码进注意力，无需显式矩阵。", "00:06:40"]], quotes: [], advice: [] },
];

export default function App() {
  const API = "http://127.0.0.1:5000";

  useEffect(() => {
    fetch(`${API}/api/results`)
      .then((r) => r.json())
      .then((data) => {
        const list = (data || []).map((d) => ({
          video_id: d.video_id,
          title: d.title,
          channel: d.channel,
          category: d.category || "general",
          rating: d.rating,
          date: d.analysis_date || d.published_date || "",
          markdown: d.analysis_markdown || "",
        }));
        setHistory(list);
      })
      .catch((err) => console.error("拉取结果失败:", err));
      fetch(`${API}/api/channels`)
      .then((r) => r.json())
      .then((data) => {
        const list = (data.channels || []).map((c) => ({
          name: c.name,
          category: c.category || "general",
          platform: c.platform || "youtube",
        }));
        setChannels(list);
      })
      .catch((err) => console.error("拉取频道失败:", err));
  }, []);
  const [days, setDays] = useState(7);
  const [running, setRunning] = useState(false);
  const [runHint, setRunHint] = useState("");
  const [anaHint, setAnaHint] = useState("");
  const [steps, setSteps] = useState(["idle", "idle", "idle", "idle"]);
  const [conns, setConns] = useState([false, false, false]);
  const [fetched, setFetched] = useState([]);
  const [showNew, setShowNew] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);

  const [history, setHistory] = useState([]);
  const [fCat, setFCat] = useState("");
  const [fChan, setFChan] = useState("");
  const [fSearch, setFSearch] = useState("");

  const [detail, setDetail] = useState(null);
  const [chOpen, setChOpen] = useState(false);
  const [channels, setChannels] = useState([]);
  const [chQuery, setChQuery] = useState("");
  const [chCat, setChCat] = useState("general");
  const [chHint, setChHint] = useState("");

  const setStep = (arr, i, v) => { const a = [...arr]; a[i] = v; return a; };

  async function runFetch() {
    setRunning(true); setShowNew(false);
    setSteps(["idle", "idle", "idle", "idle"]); setConns([false, false, false]);
    setSteps((s) => setStep(s, 0, "active")); setRunHint("触发运行…");
    await sleep(400);
    setSteps((s) => setStep(setStep(s, 0, "done"), 1, "active")); setConns((c) => setStep(c, 0, true));
    setRunHint(`正在调用 agent 拉取最近 ${days} 天并去重…（可能要等 1-2 分钟）`);
    try {
      const r = await fetch(`${API}/api/podcast/list`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ days: Number(days) }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "拉取失败");
      const eps = (data.episodes || []).map((e) => ({
        video_id: e.video_id,
        title: e.title,
        channel: e.channel,
        category: e.category || "general",
        platform: e.platform || "youtube",
        checked: true,
      }));
      setSteps((s) => setStep(s, 1, "done")); setConns((c) => setStep(c, 1, true));
      setFetched(eps);
      setShowNew(true);
      setRunHint(`发现 ${eps.length} 个新集，请在下方勾选`);
    } catch (err) {
      console.error(err);
      setSteps((s) => setStep(s, 1, "idle"));
      setRunHint("拉取失败：" + err.message);
    } finally {
      setRunning(false);
    }
  }

 async function refreshResults() {
    const r = await fetch(`${API}/api/results`);
    const data = await r.json();
    setHistory((data || []).map((d) => ({
      video_id: d.video_id, title: d.title, channel: d.channel,
      category: d.category || "general", rating: d.rating,
      date: d.analysis_date || d.published_date || "",
      markdown: d.analysis_markdown || "",
    })));
  }

  async function runAnalyze() {
    const picks = fetched.filter((e) => e.checked);
    if (!picks.length) { setAnaHint("请先勾选至少一集"); return; }
    setAnalyzing(true);
    setSteps((s) => setStep(s, 2, "active")); setConns((c) => setStep(c, 1, true));
    setAnaHint(`正在调用 agent 分析 ${picks.length} 集…（每集约 1-2 分钟，请耐心等待）`);
    try {
      const ids = picks.map((p) => p.video_id);
      const r = await fetch(`${API}/api/podcast/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ video_ids: ids }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "分析失败");
      setSteps((s) => setStep(setStep(s, 2, "done"), 3, "active")); setConns((c) => setStep(c, 2, true));
      setAnaHint("正在存档…"); await sleep(500);
      setSteps((s) => setStep(s, 3, "done"));
      await refreshResults();
      setFetched((f) => f.filter((e) => !e.checked));
      const okCount = (data.analyzed || []).length;
      const skipCount = (data.skipped || []).length;
      setAnaHint(`完成 ✓ 成功分析 ${okCount} 集${skipCount ? `，跳过 ${skipCount} 集（无字幕等）` : ""}`);
    } catch (err) {
      console.error(err);
      setSteps((s) => setStep(s, 2, "idle"));
      setAnaHint("分析失败：" + err.message);
    } finally {
      setAnalyzing(false);
    }
  }

  function clearUnchecked() {
    setFetched((f) => f.filter((e) => e.checked));
    setAnaHint("已清除未选的集");
  }

  const toggleNew = (i) => setFetched((f) => f.map((e, j) => j === i ? { ...e, checked: !e.checked } : e));
  const selectAll = (v) => setFetched((f) => f.map((e) => ({ ...e, checked: v })));
  if (showNew && fetched.length === 0) setShowNew(false);

  const channelOptions = [...new Set(history.map((h) => h.channel))];
  const rows = history.filter((h) =>
    (!fCat || h.category === fCat) && (!fChan || h.channel === fChan) &&
    (!fSearch || h.title.toLowerCase().includes(fSearch.toLowerCase())));

  async function refreshChannels() {
    const r = await fetch(`${API}/api/channels`);
    const data = await r.json();
    setChannels((data.channels || []).map((c) => ({
      name: c.name, category: c.category || "general", platform: c.platform || "youtube",
    })));
  }
  async function removeChannel(i) {
    const name = channels[i].name;
    try {
      const r = await fetch(`${API}/api/channels/remove`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!r.ok) throw new Error("删除失败");
      await refreshChannels();
    } catch (err) {
      console.error(err); alert("删除失败：" + err.message);
    }
  }
  async function addChannel() {
    if (!chQuery.trim()) { setChHint("请输入频道名 / @handle / 链接"); return; }
    setChHint("正在解析并添加…");
    try {
      const r = await fetch(`${API}/api/channels/add`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: chQuery.trim(), category: chCat }),
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.error || "添加失败");
      setChQuery(""); setChHint("已添加 ✓");
      await refreshChannels();
    } catch (err) {
      console.error(err); setChHint("添加失败：" + err.message);
    }
  }

  const StepNode = ({ i, label }) => (
    <div className={`step ${steps[i]}`}>
      <div className="snode">{steps[i] === "active" ? <span className="spin"></span> : steps[i] === "done" ? "✓" : i + 1}</div>
      <div className="slabel">{label}</div>
    </div>
  );

  return (
    <>
      <div style={{ position: "fixed", inset: 0, zIndex: -2 }} aria-hidden="true">
        <MeshGradient
          style={{ width: "100%", height: "100%" }}
          colors={["#72b9bb", "#b5d9d9", "#ffd1bd", "#ffebe0", "#8cc5b8", "#dbf4a4"]}
          distortion={1.2}
          swirl={0.6}
          speed={0.8}
          offsetX={0.08}
        />
        <div style={{ position: "absolute", inset: 0, background: "rgba(255,255,255,0.02)", pointerEvents: "none" }} />
      </div>

      <div className="wrap">
        <div className="top">
          <div className="eq" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
          <div>
            <h1>AI 播客自动监控系统</h1>
            <p className="sub">监控 YouTube 与 B 站，自动提炼最新一期的关键内容</p>
          </div>
          <button className="btn-ghost" style={{ marginLeft: "auto" }} onClick={() => setChOpen(true)}>⚙ 管理订阅</button>
        </div>

        <div className="stack">
          <section className="card">
            <div className="label">运行流程</div>
            <div className="flowtag">SKILL 自动化流水线 · 点立即运行后逐步执行</div>
            <div className="steps">
              <StepNode i={0} label="触发" />
              <div className={`sconn ${conns[0] ? "fill" : ""}`}></div>
              <StepNode i={1} label="拉取去重" />
              <div className={`sconn ${conns[1] ? "fill" : ""}`}></div>
              <StepNode i={2} label="AI 分析" />
              <div className={`sconn ${conns[2] ? "fill" : ""}`}></div>
              <StepNode i={3} label="存档" />
            </div>

            <div className="runbar">
              <span className="field">拉取最近 <input type="number" min="1" max="30" value={days} onChange={(e) => setDays(e.target.value)} /> 天</span>
              <button className="btn-primary" onClick={runFetch} disabled={running}>
                {running ? <span className="spinner"></span> : "▸"}{running ? "运行中…" : "立即运行"}
              </button>
              <span style={{ color: "var(--muted)", fontSize: 13 }}>{runHint}</span>
            </div>

            {showNew && (
              <div style={{ marginTop: 22, paddingTop: 20, borderTop: "1px solid var(--border2)" }}>
                <div className="newhead">
                  <div style={{ fontWeight: 600 }}>选择要分析的集</div>
                  <span className="newcount">{fetched.length} 个新集</span>
                </div>
                <div className="selrow">
                  <button className="linkbtn" onClick={() => selectAll(true)}>全选</button>
                  <button className="linkbtn" onClick={() => selectAll(false)}>全不选</button>
                </div>
                <div>
                  {fetched.map((e, i) => (
                    <label className="ep" key={e.video_id}>
                      <input type="checkbox" checked={e.checked} onChange={() => toggleNew(i)} />
                      <span className="body">
                        <span className="t">{e.title}</span>
                        <span className="m">{e.channel} <span className="cat" style={catStyle(e.category)}>{catLabel(e.category)}</span> <span className="plat">{e.platform}</span></span>
                      </span>
                    </label>
                  ))}
                </div>
                <div style={{ marginTop: 16, display: "flex", alignItems: "center", gap: 12 }}>
                   <button className="btn-ghost" onClick={runAnalyze} disabled={analyzing}>分析选中的集</button>
                   <button className="btn-ghost" onClick={clearUnchecked} disabled={analyzing}>清除未选</button>
                   <span style={{ color: "var(--muted)", fontSize: 13 }}>
                     {analyzing && <span className="spinner dark"></span>} {anaHint}
                   </span>
                 </div>
              </div>
            )}
          </section>

          <section className="card">
            <div className="label">分析结果</div>
            <div className="filterbar">
              <select value={fCat} onChange={(e) => setFCat(e.target.value)}>
                <option value="">全部分类</option>
                <option value="ai-news">AI 资讯</option>
                <option value="ai-vc">AI 投资</option>
                <option value="ai-interviews">AI 访谈</option>
                <option value="general">综合</option>
              </select>
              <select value={fChan} onChange={(e) => setFChan(e.target.value)}>
                <option value="">全部博主</option>
                {channelOptions.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <span className="search"><input placeholder="按标题搜索…" value={fSearch} onChange={(e) => setFSearch(e.target.value)} /></span>
            </div>
            <div style={{ marginTop: 8 }}>
              {rows.length === 0 ? <div className="empty">没有匹配的结果。换个筛选试试。</div> :
                rows.map((h) => (
                  <div className="row" key={h.video_id} onClick={() => setDetail(h)}>
                    <span className="dot" style={{ background: (CAT[h.category] || CAT.general).color }}></span>
                    <span className="t">{h.title}</span>
                    <span className="ch">{h.channel}</span>
                    <span className="cat" style={catStyle(h.category)}>{catLabel(h.category)}</span>
                    <span className="arrow">›</span>
                  </div>
                ))}
            </div>
          </section>
        </div>
      </div>

      {/* 遮罩 */}
      <div className={`scrim ${detail || chOpen ? "open" : ""}`} onClick={() => { setDetail(null); setChOpen(false); }}></div>

      {/* 详情抽屉 */}
      <aside className={`drawer ${detail ? "open" : ""}`}>
        {detail && (
          <>
            <div className="dhead">
              <button className="dclose" onClick={() => setDetail(null)}>×</button>
              <h2 style={{ fontSize: 18, paddingRight: 34 }}>{detail.title}</h2>
              <div className="dmeta">{detail.channel} · {detail.date} <span className="cat" style={catStyle(detail.category)}>{catLabel(detail.category)}</span> <span className="rating">{detail.rating}</span></div>
            </div>
            <div className="dbody" style={{ whiteSpace: "pre-wrap" }}>
              {detail.markdown
                ? detail.markdown.split("\n").map((line, i) => {
                    if (line.startsWith("## ")) return <h3 key={i}>{line.slice(3)}</h3>;
                    if (line.startsWith("> ")) return <div className="quote" key={i}>{line.slice(2)}</div>;
                    if (line.startsWith("- ")) return <li key={i} style={{ marginLeft: 18 }}>{line.slice(2)}</li>;
                    if (line.trim() === "") return <br key={i} />;
                    return <p key={i}>{line}</p>;
                  })
                : <p>暂无分析内容</p>}
             </div>
          </>
        )}
      </aside>

      {/* 订阅管理抽屉 */}
      <aside className={`drawer left ${chOpen ? "open" : ""}`}>
        <div className="dhead">
          <button className="dclose" onClick={() => setChOpen(false)}>×</button>
          <h2 style={{ fontSize: 18, paddingRight: 34 }}>管理订阅</h2>
          <div className="dmeta">{channels.length} 个订阅博主</div>
        </div>
        <div className="dbody">
          <div>
            {channels.map((c, i) => (
              <div className="chitem" key={i}>
                <span className="body"><span className="nm">{c.name}</span>
                  <span className="sb"><span className="cat" style={catStyle(c.category)}>{catLabel(c.category)}</span> <span className="plat">{c.platform}</span></span></span>
                <button className="chdel" onClick={() => removeChannel(i)}>×</button>
              </div>
            ))}
          </div>
          <div className="addbox">
            <div style={{ fontWeight: 700, marginBottom: 10 }}>添加博主</div>
            <input placeholder="频道名 / @handle / 链接" value={chQuery} onChange={(e) => setChQuery(e.target.value)} />
            <select value={chCat} onChange={(e) => setChCat(e.target.value)}>
              <option value="general">综合</option>
              <option value="ai-news">AI 资讯</option>
              <option value="ai-vc">AI 投资</option>
              <option value="ai-interviews">AI 访谈</option>
            </select>
            <button className="btn-primary" style={{ width: "100%", justifyContent: "center" }} onClick={addChannel}>＋ 添加</button>
            <div style={{ color: "var(--muted)", fontSize: 12.5, marginTop: 8 }}>{chHint}</div>
          </div>
        </div>
      </aside>
    </>
  );
}