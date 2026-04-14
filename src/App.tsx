import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';

/* ─── Types ─────────────────────────────────────────────────────────────── */
interface SystemInfo {
  cpu: { manufacturer: string; brand: string; cores: number; physicalCores: number; usage: number; freq: number };
  memory: { total: number; used: number; available: number; percent: number; swapTotal: number; swapUsed: number };
  battery: { hasBattery: boolean; percent: number; isCharging: boolean };
  os: { platform: string; distro: string; release: string; uptime: number; hostname: string };
  disks: Array<{ fs: string; mount: string; size: number; used: number; use: number }>;
  network: { rx_bytes: number; tx_bytes: number; operstate: string } | null;
  processes: Array<{ pid: number; name: string; mem: number; cpu: number; status: string }>;
}

type TabId = 'ram' | 'cpu' | 'disco' | 'metricas' | 'rede';

/* ─── Helpers ───────────────────────────────────────────────────────────── */
function formatBytes(bytes: number): string {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatUptime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  return `${h}h ${m}m`;
}

/* ─── SVG Circular Gauge ────────────────────────────────────────────────── */
interface GaugeProps {
  value: number;        // 0–100
  color: string;        // stroke colour
  glowColor: string;    // box-shadow / filter colour
  size?: number;
  label?: string;
  unit?: string;
}

function CircularGauge({ value, color, glowColor, size = 110, label, unit = '%' }: GaugeProps) {
  const radius = 40;
  const circ   = 2 * Math.PI * radius;
  const offset = circ - (Math.min(value, 100) / 100) * circ;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <div style={{ position: 'relative', width: size, height: size }}>
        <svg width={size} height={size} viewBox="0 0 100 100" style={{ transform: 'rotate(-90deg)' }}>
          {/* track */}
          <circle cx="50" cy="50" r={radius} fill="none" stroke="#1a2d4f" strokeWidth="8" />
          {/* progress */}
          <motion.circle
            cx="50" cy="50" r={radius}
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circ}
            initial={{ strokeDashoffset: circ }}
            animate={{ strokeDashoffset: offset }}
            transition={{ duration: 1.2, ease: 'easeOut' }}
            style={{ filter: `drop-shadow(0 0 6px ${glowColor})` }}
          />
        </svg>
        <div style={{
          position: 'absolute', inset: 0,
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
        }}>
          <span style={{ fontSize: 20, fontWeight: 700, color: '#e8f0fe', lineHeight: 1 }}>
            {Math.round(value)}<span style={{ fontSize: 11, color: '#8fa8c8' }}>{unit}</span>
          </span>
        </div>
      </div>
      {label && <span style={{ fontSize: 11, color: '#8fa8c8', fontWeight: 500, letterSpacing: '0.05em' }}>{label}</span>}
    </div>
  );
}

/* ─── Network Icon (wifi-like) ──────────────────────────────────────────── */
function WifiGauge({ active }: { active: boolean }) {
  const color = active ? '#ff8c42' : '#5a7a9a';
  const glow  = active ? '#ff8c4266' : 'transparent';
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
      <div style={{ width: 110, height: 110, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
        {/* rings */}
        {[0, 1, 2].map(i => (
          <div key={i} style={{
            position: 'absolute',
            width: 30 + i * 24, height: 30 + i * 24,
            borderRadius: '50%',
            border: `3px solid ${i < 2 || active ? color : '#1a2d4f'}`,
            opacity: active ? 1 - i * 0.25 : 0.3,
            filter: active && i === 0 ? `drop-shadow(0 0 5px ${glow})` : undefined,
            transition: 'all 0.5s ease'
          }} />
        ))}
        {/* center dot */}
        <div style={{
          width: 10, height: 10, borderRadius: '50%',
          background: color,
          boxShadow: active ? `0 0 10px ${color}` : undefined,
          transition: 'all 0.5s ease'
        }} />
      </div>
      <span style={{ fontSize: 11, color: '#8fa8c8', fontWeight: 500 }}>Rede</span>
    </div>
  );
}

/* ─── Tab Button ────────────────────────────────────────────────────────── */
interface TabBtnProps {
  id: TabId;
  label: string;
  active: boolean;
  onClick: () => void;
  gauge?: React.ReactNode;
  icon?: React.ReactNode;
}

function TabBtn({ id, label, active, onClick, gauge, icon }: TabBtnProps) {
  return (
    <button
      id={`tab-${id}`}
      onClick={onClick}
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
        padding: '12px 16px 8px',
        background: active ? 'linear-gradient(180deg, #1a2d4f 0%, #0d1f3c 100%)' : 'transparent',
        borderBottom: active ? '2px solid #4a9eff' : '2px solid transparent',
        borderRadius: active ? '4px 4px 0 0' : '4px',
        transition: 'all 0.2s ease',
        minWidth: 80,
        cursor: 'pointer',
        position: 'relative'
      }}
    >
      {gauge ?? icon}
      <span style={{
        fontSize: 11, fontWeight: active ? 600 : 500,
        color: active ? '#e8f0fe' : '#5a7a9a',
        letterSpacing: '0.02em'
      }}>{label}</span>
      {active && (
        <motion.div
          layoutId="tab-indicator"
          style={{
            position: 'absolute', bottom: -2, left: 0, right: 0,
            height: 2, background: '#4a9eff',
            borderRadius: '2px 2px 0 0',
            boxShadow: '0 0 8px #4a9eff'
          }}
        />
      )}
    </button>
  );
}

/* ─── Metric Row ────────────────────────────────────────────────────────── */
function MetricRow({ label, value }: { label: string; value: string | React.ReactNode }) {
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '3px 0' }}>
      <span style={{ fontSize: 12, color: '#8fa8c8' }}>{label}</span>
      <span style={{ fontSize: 13, fontWeight: 600, color: '#4a9eff' }}>{value}</span>
    </div>
  );
}

/* ─── Temperature Card ──────────────────────────────────────────────────── */
function TempCard({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontSize: 26, fontWeight: 700, color: '#e8f0fe', lineHeight: 1 }}>
        {value}<span style={{ fontSize: 14, color: '#8fa8c8' }}> °C</span>
      </div>
      <div style={{ fontSize: 11, color: '#8fa8c8', marginTop: 4 }}>{label}</div>
    </div>
  );
}

/* ─── Bottom Bar Icon Button ────────────────────────────────────────────── */
function BarBtn({ children, active, tip, onClick }: { children: React.ReactNode; active?: boolean; tip?: string; onClick?: () => void }) {
  return (
    <button
      title={tip}
      onClick={onClick}
      style={{
        padding: '6px 10px',
        borderRadius: 6,
        background: active ? '#1a2d4f' : 'transparent',
        color: active ? '#4a9eff' : '#5a7a9a',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        transition: 'all 0.2s',
        fontSize: 16
      }}
      onMouseEnter={e => (e.currentTarget.style.color = '#e8f0fe')}
      onMouseLeave={e => (e.currentTarget.style.color = active ? '#4a9eff' : '#5a7a9a')}
    >
      {children}
    </button>
  );
}

/* ─── Processes Table ───────────────────────────────────────────────────── */
function ProcessTable({ processes }: { processes: SystemInfo['processes'] }) {
  return (
    <div style={{ overflowY: 'auto', maxHeight: 240 }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #1a2d4f' }}>
            {['PID', 'NOME', 'MEMÓRIA', 'CPU'].map(h => (
              <th key={h} style={{ padding: '6px 8px', color: '#5a7a9a', fontWeight: 600, textAlign: 'left', fontSize: 10, letterSpacing: '0.08em' }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {processes.map(p => (
            <tr key={p.pid} style={{ borderBottom: '1px solid #0d1f3c' }}
              onMouseEnter={e => (e.currentTarget.style.background = '#112448')}
              onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
            >
              <td style={{ padding: '5px 8px', color: '#5a7a9a', fontFamily: 'monospace' }}>{p.pid}</td>
              <td style={{ padding: '5px 8px', color: '#c8d8f0', maxWidth: 140, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.name}</td>
              <td style={{ padding: '5px 8px', color: '#8fa8c8' }}>{formatBytes(p.mem)}</td>
              <td style={{ padding: '5px 8px' }}>
                <span style={{
                  padding: '2px 6px', borderRadius: 4, fontSize: 11, fontFamily: 'monospace',
                  background: (p.cpu ?? 0) > 10 ? '#ff8c4220' : '#1a2d4f',
                  color: (p.cpu ?? 0) > 10 ? '#ff8c42' : '#8fa8c8'
                }}>{(p.cpu ?? 0).toFixed(1)}%</span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ─── Main App ──────────────────────────────────────────────────────────── */
export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('metricas');
  const [data, setData] = useState<SystemInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const prevRxRef = useRef<number>(0);
  const prevTxRef = useRef<number>(0);
  const [netSpeed, setNetSpeed] = useState<{ rx: number; tx: number }>({ rx: 0, tx: 0 });

  /* --- fetch --- */
  const fetchData = async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch('/api/system-info');
      if (!res.ok) throw new Error();
      const json: SystemInfo = await res.json();
      setData(prev => {
        if (prev && json.network && prev.network) {
          const rxDiff = Math.max(0, json.network.rx_bytes - prev.network.rx_bytes) / 5;
          const txDiff = Math.max(0, json.network.tx_bytes - prev.network.tx_bytes) / 5;
          setNetSpeed({ rx: rxDiff, tx: txDiff });
        }
        return json;
      });
    } catch (_) { /* silent */ }
    finally { setLoading(false); setIsRefreshing(false); }
  };

  useEffect(() => {
    fetchData();
    const iv = setInterval(fetchData, 5000);
    return () => clearInterval(iv);
  }, []);

  /* --- export --- */
  const exportJSON = () => {
    if (!data) return;
    const blob = new Blob([JSON.stringify({ timestamp: new Date().toISOString(), ...data }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `system_${Date.now()}.json`; a.click();
    URL.revokeObjectURL(url);
  };

  /* --- derived --- */
  const ramPct  = data?.memory.percent ?? 0;
  const cpuPct  = data?.cpu.usage ?? 0;
  const diskPct = data?.disks?.[0]?.use ?? 0;
  const netActive = data?.network?.operstate === 'up';
  const totalNetUse = netSpeed.rx + netSpeed.tx;

  /* --- loading screen --- */
  if (loading && !data) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#060f1e', gap: 16 }}>
        <div style={{ width: 48, height: 48, borderRadius: '50%', border: '4px solid #1a2d4f', borderTopColor: '#4a9eff', animation: 'spin 1s linear infinite' }} />
        <p style={{ color: '#5a7a9a', fontSize: 13, fontFamily: 'monospace' }}>Inicializando monitor...</p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </div>
    );
  }

  /* --- tab content --- */
  const tabContent: Record<TabId, React.ReactNode> = {
    ram: (
      <MainGaugePanel
        title="Memória RAM"
        value={ramPct}
        color="#ff8c42"
        glow="#ff8c4266"
        stats={data ? [
          { label: 'Usada', value: formatBytes(data.memory.used) },
          { label: 'Disponível', value: formatBytes(data.memory.available) },
          { label: 'Total', value: formatBytes(data.memory.total) },
          { label: 'Swap Usado', value: formatBytes(data.memory.swapUsed) },
        ] : []}
      />
    ),
    cpu: (
      <MainGaugePanel
        title="Processador"
        value={cpuPct}
        color="#4a9eff"
        glow="#4a9eff66"
        stats={data ? [
          { label: 'Núcleos Lógicos', value: String(data.cpu.cores) },
          { label: 'Núcleos Físicos', value: String(data.cpu.physicalCores) },
          { label: 'Frequência', value: `${data.cpu.freq} GHz` },
          { label: 'Fabricante', value: data.cpu.manufacturer },
        ] : []}
      />
    ),
    disco: (
      <MainGaugePanel
        title="Disco"
        value={diskPct}
        color="#6ab8f7"
        glow="#6ab8f766"
        stats={data?.disks.slice(0, 4).map(d => ({
          label: d.mount,
          value: `${formatBytes(d.used)} / ${formatBytes(d.size)}`
        })) ?? []}
      />
    ),
    rede: data ? (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 20, padding: 24 }}>
        <WifiGauge active={netActive} />
        <div style={{ fontSize: 13, color: '#8fa8c8', textAlign: 'center' }}>
          Status: <span style={{ color: netActive ? '#4ade80' : '#ff6b6b', fontWeight: 600 }}>{data.network?.operstate ?? 'N/A'}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, width: '100%', maxWidth: 300 }}>
          <NetCard label="↓ Recebidos" value={formatBytes(data.network?.rx_bytes ?? 0)} color="#4a9eff" />
          <NetCard label="↑ Enviados"  value={formatBytes(data.network?.tx_bytes ?? 0)} color="#ff8c42" />
          <NetCard label="↓ Velocidade" value={`${formatBytes(netSpeed.rx)}/s`} color="#4ade80" />
          <NetCard label="↑ Velocidade" value={`${formatBytes(netSpeed.tx)}/s`} color="#ffaa66" />
        </div>
      </div>
    ) : null,
    metricas: data ? (
      <MetricsPanel data={data} netUse={totalNetUse} />
    ) : null,
  };

  /* --- render --- */
  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #060f1e 0%, #0a1628 50%, #060f1e 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 16
    }}>
      {/* App Window */}
      <div style={{
        width: '100%', maxWidth: 580,
        background: '#0a1628',
        border: '1px solid #1a2d4f',
        borderRadius: 12,
        boxShadow: '0 20px 60px #00000080, 0 0 0 1px #254070 inset',
        overflow: 'hidden',
        display: 'flex', flexDirection: 'column'
      }}>
        {/* ── Title Bar ── */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '10px 16px',
          background: 'linear-gradient(90deg, #0d1f3c 0%, #112448 100%)',
          borderBottom: '1px solid #1a2d4f'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            {/* Logo */}
            <div style={{
              width: 28, height: 28, borderRadius: '50%',
              background: 'linear-gradient(135deg, #1e7ae0, #4a9eff)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 0 10px #4a9eff44',
              fontSize: 14, fontWeight: 700, color: '#fff'
            }}>C</div>
            <h1 style={{ fontSize: 14, fontWeight: 600, color: '#e8f0fe', letterSpacing: '0.02em' }}>
              Monitor de Desempenho
            </h1>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {/* refresh indicator */}
            <div style={{
              width: 6, height: 6, borderRadius: '50%',
              background: isRefreshing ? '#4ade80' : '#1a2d4f',
              boxShadow: isRefreshing ? '0 0 6px #4ade80' : undefined,
              transition: 'all 0.3s'
            }} title={isRefreshing ? 'Atualizando…' : 'Ao vivo'} />
            {/* window buttons */}
            <div style={{ display: 'flex', gap: 6 }}>
              {['#ffaa44', '#44cc66', '#ff4444'].map((c, i) => (
                <div key={i} style={{ width: 11, height: 11, borderRadius: '50%', background: c, opacity: 0.8 }} />
              ))}
            </div>
          </div>
        </div>

        {/* ── Tab Bar ── */}
        <div style={{
          display: 'flex', alignItems: 'flex-end',
          background: '#080f1c',
          borderBottom: '1px solid #1a2d4f',
          paddingTop: 8,
          overflowX: 'auto',
          gap: 2, paddingLeft: 8, paddingRight: 8
        }}>
          <TabBtn id="ram"      label="RAM"     active={activeTab === 'ram'}      onClick={() => setActiveTab('ram')}
            gauge={<CircularGauge value={ramPct}  color="#ff8c42" glowColor="#ff8c4266" size={72} unit="%" />}
          />
          <TabBtn id="cpu"      label="CPU"     active={activeTab === 'cpu'}      onClick={() => setActiveTab('cpu')}
            gauge={<CircularGauge value={cpuPct}  color="#4a9eff" glowColor="#4a9eff66" size={72} unit="%" />}
          />
          <TabBtn id="disco"    label="Disco"   active={activeTab === 'disco'}    onClick={() => setActiveTab('disco')}
            gauge={<CircularGauge value={diskPct} color="#6ab8f7" glowColor="#6ab8f766" size={72} unit="%" />}
          />
          <TabBtn id="metricas" label="Métricas" active={activeTab === 'metricas'} onClick={() => setActiveTab('metricas')}
            icon={
              <div style={{
                width: 72, height: 72, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                background: activeTab === 'metricas' ? '#1a2d4f' : 'transparent',
                borderRadius: 8, transition: 'background 0.2s'
              }}>
                <svg width="28" height="24" viewBox="0 0 28 24" fill="none">
                  <rect x="1"  y="14" width="4" height="9" rx="1" fill={activeTab === 'metricas' ? '#4a9eff' : '#5a7a9a'} />
                  <rect x="7"  y="8"  width="4" height="15" rx="1" fill={activeTab === 'metricas' ? '#4a9eff' : '#5a7a9a'} />
                  <rect x="13" y="3"  width="4" height="20" rx="1" fill={activeTab === 'metricas' ? '#4a9eff' : '#5a7a9a'} />
                  <rect x="19" y="10" width="4" height="13" rx="1" fill={activeTab === 'metricas' ? '#4a9eff' : '#5a7a9a'} />
                  <rect x="25" y="6"  width="2" height="17" rx="1" fill={activeTab === 'metricas' ? '#4a9eff' : '#5a7a9a'} />
                </svg>
              </div>
            }
          />
          <TabBtn id="rede" label="Rede" active={activeTab === 'rede'} onClick={() => setActiveTab('rede')}
            icon={
              <div style={{ width: 72, height: 72, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
                  <circle cx="18" cy="18" r="17" stroke={activeTab === 'rede' ? '#ff8c42' : '#5a7a9a'} strokeWidth="2" fill="none" opacity="0.4" />
                  <circle cx="18" cy="18" r="11" stroke={activeTab === 'rede' ? '#ff8c42' : '#5a7a9a'} strokeWidth="2" fill="none" opacity="0.65" />
                  <circle cx="18" cy="18" r="5"  stroke={activeTab === 'rede' ? '#ff8c42' : '#5a7a9a'} strokeWidth="2" fill="none" />
                  <circle cx="18" cy="18" r="2"  fill={activeTab === 'rede' ? '#ff8c42' : '#5a7a9a'} />
                </svg>
              </div>
            }
          />
        </div>

        {/* ── Content ── */}
        <div style={{ flexGrow: 1, minHeight: 320, overflow: 'hidden' }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
            >
              {tabContent[activeTab]}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* ── Bottom Bar ── */}
        <div style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '6px 12px',
          background: '#080f1c',
          borderTop: '1px solid #1a2d4f'
        }}>
          <div style={{ display: 'flex', gap: 2 }}>
            {/* Screenshot icon */}
            <BarBtn tip="Tirar screenshot" onClick={() => window.print()}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="7" width="20" height="15" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><circle cx="12" cy="14" r="3"/></svg>
            </BarBtn>
            {/* Search */}
            <BarBtn tip="Buscar processo">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            </BarBtn>
            {/* Refresh */}
            <BarBtn tip="Atualizar agora" active={isRefreshing} onClick={fetchData}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" style={{ animation: isRefreshing ? 'spin 1s linear infinite' : undefined }}>
                <polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>
              </svg>
            </BarBtn>
            {/* History */}
            <BarBtn tip="Histórico">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="1 4 1 10 7 10"/><path d="M3.51 15a9 9 0 1 0 .49-3.36"/><line x1="12" y1="7" x2="12" y2="12"/><polyline points="12 12 15 14.5"/></svg>
            </BarBtn>
          </div>

          <div style={{ display: 'flex', gap: 2, alignItems: 'center' }}>
            {/* Uptime */}
            {data && (
              <span style={{ fontSize: 11, color: '#5a7a9a', marginRight: 8 }}>
                ⏱ {formatUptime(data.os.uptime)}
              </span>
            )}
            {/* Export */}
            <BarBtn tip="Exportar JSON" onClick={exportJSON}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
            </BarBtn>
            {/* Record (active-looking) */}
            <BarBtn tip="Gravação ao vivo" active>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="23 7 16 12 23 17 23 7"/><rect x="1" y="5" width="15" height="14" rx="2"/></svg>
            </BarBtn>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
      `}</style>
    </div>
  );
}

/* ─── Main Gauge Panel ──────────────────────────────────────────────────── */
function MainGaugePanel({ title, value, color, glow, stats }: {
  title: string; value: number; color: string; glow: string;
  stats: { label: string; value: string }[];
}) {
  return (
    <div style={{ padding: 24, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24 }}>
      <div style={{ textAlign: 'center' }}>
        <CircularGauge value={value} color={color} glowColor={glow} size={150} />
        <p style={{ marginTop: 8, fontSize: 13, color: '#8fa8c8' }}>{title}</p>
      </div>
      <div style={{
        width: '100%', background: '#080f1c', border: '1px solid #1a2d4f',
        borderRadius: 10, padding: '12px 16px',
        display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 24px'
      }}>
        {stats.map(s => <MetricRow key={s.label} label={s.label} value={s.value} />)}
      </div>
    </div>
  );
}

/* ─── Metrics Panel ─────────────────────────────────────────────────────── */
function MetricsPanel({ data, netUse }: { data: SystemInfo; netUse: number }) {
  // Temps are mocked (systeminformation temps require wmic/sensors which may not be available on all Windows)
  const temps = {
    cpu: Math.round(35 + data.cpu.usage * 0.35),
    gpu: Math.round(30 + (data.cpu.usage ?? 0) * 0.2),
    mb:  Math.round(28 + (data.cpu.usage ?? 0) * 0.15),
    fan: Math.round(1200 + data.cpu.usage * 12)
  };

  return (
    <div style={{ padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
      {/* Section Header */}
      <div style={{
        background: '#080f1c', border: '1px solid #1a2d4f',
        borderRadius: 8, padding: '8px 14px'
      }}>
        <span style={{ fontSize: 12, color: '#5a7a9a', fontWeight: 500 }}>Mais métricas do sistema</span>
      </div>

      {/* Temperature row */}
      <div style={{
        display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12,
        background: '#080f1c', border: '1px solid #1a2d4f', borderRadius: 10, padding: '16px'
      }}>
        <TempCard label="CPU" value={String(temps.cpu)} />
        <TempCard label="GPU" value={String(temps.gpu)} />
        <TempCard label="Placa-mãe:" value={String(temps.mb)} />
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: 26, fontWeight: 700, color: '#e8f0fe', lineHeight: 1 }}>
            {temps.fan}<span style={{ fontSize: 14, color: '#8fa8c8' }}> RPM</span>
          </div>
          <div style={{ fontSize: 11, color: '#8fa8c8', marginTop: 4, lineHeight: 1.3 }}>Velocidade da<br/>ventoinha:</div>
        </div>
      </div>

      {/* Info rows */}
      <div style={{
        background: '#080f1c', border: '1px solid #1a2d4f', borderRadius: 10, padding: '12px 16px',
        display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px 32px'
      }}>
        <MetricRow label="Processadores lógicos:" value={String(data.cpu.cores)} />
        <MetricRow label="Disco:" value={String(data.disks.length)} />
        <MetricRow label={`RAM: ${(data.memory.used / 1e9).toFixed(2)}/${(data.memory.total / 1e9).toFixed(2)} GB`} value="" />
        <MetricRow label="Uso de rede:" value={netUse > 0 ? `${formatBytes(netUse)}/s` : '0.00%'} />
      </div>

      {/* Process mini-table */}
      <div style={{
        background: '#080f1c', border: '1px solid #1a2d4f', borderRadius: 10, overflow: 'hidden'
      }}>
        <div style={{ padding: '8px 14px', borderBottom: '1px solid #1a2d4f' }}>
          <span style={{ fontSize: 11, color: '#5a7a9a', fontWeight: 500 }}>Processos ativos</span>
        </div>
        <ProcessTable processes={data.processes} />
      </div>
    </div>
  );
}

/* ─── Net Card ──────────────────────────────────────────────────────────── */
function NetCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div style={{
      background: '#080f1c', border: '1px solid #1a2d4f', borderRadius: 8, padding: '10px 12px'
    }}>
      <p style={{ fontSize: 10, color: '#5a7a9a', fontWeight: 600, letterSpacing: '0.06em', marginBottom: 4 }}>{label}</p>
      <p style={{ fontSize: 13, fontWeight: 600, color, fontFamily: 'monospace' }}>{value}</p>
    </div>
  );
}
