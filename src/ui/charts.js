import Chart from 'chart.js/auto';
import { CASE_STATUSES } from '../data/referenceData.js';

let activeCharts = [];

export function destroyAdminCharts() {
  activeCharts.forEach((chart) => {
    try {
      chart.destroy();
    } catch {
      // ignore if canvas already removed
    }
  });
  activeCharts = [];
}

export function renderAdminCharts(state) {
  destroyAdminCharts();

  const districtCanvas = document.getElementById('adminDistrictChart');
  const statusCanvas = document.getElementById('adminStatusChart');
  const trendCanvas = document.getElementById('adminTrendChart');

  if (!districtCanvas || !statusCanvas || !trendCanvas) return;

  // 1. District Bar Chart
  const districtMap = new Map();
  state.cases.forEach((c) => {
    districtMap.set(c.district, (districtMap.get(c.district) || 0) + 1);
  });
  const districtLabels = Array.from(districtMap.keys());
  const districtValues = Array.from(districtMap.values());

  activeCharts.push(
    new Chart(districtCanvas, {
      type: 'bar',
      data: {
        labels: districtLabels,
        datasets: [
          {
            label: 'Reported Cases',
            data: districtValues,
            backgroundColor: '#0d9488',
            borderRadius: 6,
            maxBarThickness: 36
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { precision: 0 }
          }
        }
      }
    })
  );

  // 2. Case Status Doughnut Chart
  const statusLabels = CASE_STATUSES.filter((s) => state.cases.some((c) => c.status === s));
  const statusValues = statusLabels.map(
    (s) => state.cases.filter((c) => c.status === s).length
  );
  const statusPalette = [
    '#334155', // Filed
    '#0d9488', // Assigned
    '#d97706', // Under Review
    '#0284c7', // In Progress
    '#7c3aed', // Hearing Scheduled
    '#16a34a', // Solved
    '#64748b'  // Closed
  ];

  activeCharts.push(
    new Chart(statusCanvas, {
      type: 'doughnut',
      data: {
        labels: statusLabels,
        datasets: [
          {
            data: statusValues,
            backgroundColor: statusPalette.slice(0, statusLabels.length),
            borderWidth: 2,
            borderColor: '#ffffff'
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { boxWidth: 12, padding: 12 }
          }
        }
      }
    })
  );

  // 3. Monthly trend chart computed from cases loaded from MySQL
  const monthBuckets = new Map();
  const now = new Date();
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-GB', { month: 'short', year: '2-digit' });
    monthBuckets.set(key, { label, filed: 0, solved: 0 });
  }
  state.cases.forEach((c) => {
    const created = new Date(c.createdAt);
    if (!Number.isNaN(created.getTime())) {
      const cKey = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}`;
      if (monthBuckets.has(cKey)) {
        monthBuckets.get(cKey).filed += 1;
      }
    }
    if (c.status === 'Solved' || c.status === 'Closed') {
      const updated = new Date(c.updatedAt || c.createdAt);
      if (!Number.isNaN(updated.getTime())) {
        const uKey = `${updated.getFullYear()}-${String(updated.getMonth() + 1).padStart(2, '0')}`;
        if (monthBuckets.has(uKey)) {
          monthBuckets.get(uKey).solved += 1;
        }
      }
    }
  });

  const trendValues = Array.from(monthBuckets.values());
  const trendLabels = trendValues.map((m) => m.label);
  const filedSeries = trendValues.map((m) => m.filed);
  const solvedSeries = trendValues.map((m) => m.solved);

  activeCharts.push(
    new Chart(trendCanvas, {
      type: 'line',
      data: {
        labels: trendLabels,
        datasets: [
          {
            label: 'Cases Filed',
            data: filedSeries,
            borderColor: '#0f233c',
            backgroundColor: 'rgba(15, 35, 60, 0.08)',
            tension: 0.25,
            fill: true
          },
          {
            label: 'Cases Solved',
            data: solvedSeries,
            borderColor: '#0d9488',
            backgroundColor: 'rgba(13, 148, 136, 0.1)',
            tension: 0.25,
            fill: true
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'bottom',
            labels: { boxWidth: 12, padding: 12 }
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: { precision: 0 }
          }
        }
      }
    })
  );
}
