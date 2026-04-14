import express from 'express';
import { createServer as createViteServer } from 'vite';
import si from 'systeminformation';
import path from 'path';

async function startServer() {
  const app = express();
  const PORT = 3000;

  // API Route for system information
  app.get('/api/system-info', async (req, res) => {
    try {
      const [cpu, mem, battery, os, disks, network, processes, load] = await Promise.all([
        si.cpu(),
        si.mem(),
        si.battery(),
        si.osInfo(),
        si.fsSize(),
        si.networkStats(),
        si.processes(),
        si.currentLoad()
      ]);

      res.json({
        cpu: {
          manufacturer: cpu.manufacturer,
          brand: cpu.brand,
          cores: cpu.cores,
          physicalCores: cpu.physicalCores,
          usage: load.currentLoad,
          freq: cpu.speed
        },
        memory: {
          total: mem.total,
          used: mem.used,
          available: mem.available,
          percent: (mem.used / mem.total) * 100,
          swapTotal: mem.swaptotal,
          swapUsed: mem.swapused
        },
        battery: {
          hasBattery: battery.hasBattery,
          percent: battery.percent,
          isCharging: battery.isCharging
        },
        os: {
          platform: os.platform,
          distro: os.distro,
          release: os.release,
          uptime: si.time().uptime,
          hostname: os.hostname
        },
        disks: disks.map(d => ({
          fs: d.fs,
          mount: d.mount,
          size: d.size,
          used: d.used,
          use: d.use
        })),
        network: network[0] ? {
          rx_bytes: network[0].rx_bytes,
          tx_bytes: network[0].tx_bytes,
          operstate: network[0].operstate
        } : null,
        processes: processes.list.slice(0, 20).map(p => ({
          pid: p.pid,
          name: p.name,
          mem: p.memRss,
          cpu: p.cpu,
          status: p.state
        }))
      });
    } catch (error) {
      console.error('Error fetching system info:', error);
      res.status(500).json({ error: 'Failed to fetch system information' });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
