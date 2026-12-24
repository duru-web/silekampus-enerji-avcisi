/**
 * ŞileKampüs: Enerji Avcısı
 * Chart.js Dinamik Skor, Enerji Küresi ve Süre Analitiği
 */

const PALETTE = ['#00F5D4', '#FEE440', '#38BDF8', '#A78BFA', '#FF9F1C', '#34D399'];

const CHART_TYPE_META = {
    bar: { title: 'Oturum Bazlı Skor Dağılımı', meta: 'Sütun (Bar) Grafik' },
    line: { title: 'Oturum Skor Gelişim Eğrisi', meta: 'Çizgi (Line) Grafik' },
    pie: { title: 'Toplam Skor Payları', meta: 'Pasta (Pie) Grafik' }
};

export class StatsChartManager {
    constructor(initialData = []) {
        this.data = Array.isArray(initialData) ? [...initialData] : [];
        this.chartType = 'bar';
        this.primaryChart = null;
        this.breakdownChart = null;

        this.dom = {
            best: document.getElementById('stat-best-score'),
            avg: document.getElementById('stat-avg-score'),
            totalOrbs: document.getElementById('stat-total-orbs'),
            count: document.getElementById('stat-session-count'),
            title: document.getElementById('primary-chart-title'),
            meta: document.getElementById('primary-chart-meta'),
            primaryCanvas: document.getElementById('scores-chart'),
            breakdownCanvas: document.getElementById('breakdown-chart')
        };

        this.bindControls();
        this.updateSummary();
        this.renderCharts();
    }

    bindControls() {
        document.querySelectorAll('.chart-btn[data-chart-type]').forEach((btn) => {
            btn.addEventListener('click', () => {
                const nextType = btn.getAttribute('data-chart-type');
                if (!nextType) return;
                this.chartType = nextType;
                document.querySelectorAll('.chart-btn[data-chart-type]').forEach((el) => {
                    el.classList.toggle('active', el === btn);
                });
                this.renderPrimaryChart();
            });
        });

        const simBtn = document.getElementById('btn-simulate-data');
        simBtn?.addEventListener('click', () => {
            this.simulateRandomSession();
        });
    }

    updateData(nextHistory) {
        this.data = Array.isArray(nextHistory) ? [...nextHistory] : [];
        this.updateSummary();
        this.renderCharts();
    }

    simulateRandomSession() {
        const names = ['Can S.', 'Defne M.', 'Arda E.', 'Elif N.', 'Kaan R.', 'Melis D.', 'Burak O.'];
        const name = names[Math.floor(Math.random() * names.length)];
        const orbs = Math.floor(Math.random() * 7) + 6; // 6..12
        const victory = Math.random() > 0.25;
        const missionBonus = victory ? 450 : (Math.random() > 0.5 ? 250 : 100);
        const score = missionBonus + orbs * 25;
        const timeUsed = Math.floor(Math.random() * 44) + 46;

        this.data.push({
            id: `sim-${Date.now()}`,
            label: `${name} (Sim)`,
            score,
            orbs,
            timeUsed,
            victory,
            isSample: true,
            date: new Date().toISOString().slice(0, 10)
        });
        if (this.data.length > 14) {
            this.data = this.data.slice(-14);
        }
        this.updateSummary();
        this.renderCharts();
    }

    updateSummary() {
        if (this.data.length === 0) return;
        const scores = this.data.map((d) => Number(d.score) || 0);
        const best = Math.max(...scores);
        const avg = Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
        const totalOrbs = this.data.reduce((sum, d) => sum + (Number(d.orbs) || 0), 0);

        if (this.dom.best) this.dom.best.textContent = String(best);
        if (this.dom.avg) this.dom.avg.textContent = String(avg);
        if (this.dom.totalOrbs) this.dom.totalOrbs.textContent = String(totalOrbs);
        if (this.dom.count) this.dom.count.textContent = String(this.data.length);
    }

    renderCharts() {
        if (typeof window.Chart === 'undefined') return;
        this.renderPrimaryChart();
        this.renderBreakdownChart();
    }

    renderPrimaryChart() {
        if (!this.dom.primaryCanvas || typeof window.Chart === 'undefined') return;
        const Chart = window.Chart;

        if (this.primaryChart) {
            this.primaryChart.destroy();
        }

        const meta = CHART_TYPE_META[this.chartType] || CHART_TYPE_META.bar;
        if (this.dom.title) this.dom.title.textContent = meta.title;
        if (this.dom.meta) this.dom.meta.textContent = meta.meta;

        const labels = this.data.map((d) => d.label);
        const scores = this.data.map((d) => d.score);
        const colors = this.data.map((_, i) => PALETTE[i % PALETTE.length]);

        const isPie = this.chartType === 'pie';
        const isLine = this.chartType === 'line';

        this.primaryChart = new Chart(this.dom.primaryCanvas, {
            type: this.chartType,
            data: {
                labels,
                datasets: [
                    {
                        label: 'Enerji Skoru',
                        data: scores,
                        backgroundColor: isPie
                            ? colors.map((c) => `${c}CC`)
                            : isLine
                                ? 'rgba(0, 245, 212, 0.16)'
                                : colors.map((c) => `${c}B8`),
                        borderColor: isPie ? '#0A0F1F' : isLine ? '#00F5D4' : colors,
                        borderWidth: isPie ? 2 : isLine ? 3 : 1.5,
                        borderRadius: this.chartType === 'bar' ? 8 : 0,
                        fill: isLine,
                        tension: 0.36,
                        pointRadius: isLine ? 5 : 0,
                        pointBackgroundColor: '#FEE440',
                        pointBorderColor: '#0A0F1F',
                        pointBorderWidth: 2
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: isPie,
                        position: 'bottom',
                        labels: {
                            color: '#CBD5E1',
                            font: { family: 'Inter, sans-serif', size: 11 },
                            boxWidth: 12,
                            padding: 12
                        }
                    },
                    tooltip: {
                        backgroundColor: 'rgba(10, 15, 31, 0.94)',
                        titleColor: '#00F5D4',
                        bodyColor: '#F8FAFC',
                        borderColor: 'rgba(0, 245, 212, 0.4)',
                        borderWidth: 1,
                        padding: 10
                    }
                },
                scales: isPie
                    ? {}
                    : {
                        x: {
                            ticks: { color: '#94A3B8', font: { family: 'Inter, sans-serif', size: 11 } },
                            grid: { color: 'rgba(148, 163, 184, 0.12)' }
                        },
                        y: {
                            beginAtZero: true,
                            ticks: { color: '#94A3B8', font: { family: 'Space Grotesk, sans-serif', size: 11 } },
                            grid: { color: 'rgba(148, 163, 184, 0.12)' }
                        }
                    }
            }
        });
    }

    renderBreakdownChart() {
        if (!this.dom.breakdownCanvas || typeof window.Chart === 'undefined') return;
        const Chart = window.Chart;

        if (this.breakdownChart) {
            this.breakdownChart.destroy();
        }

        const recent = this.data.slice(-8);
        const labels = recent.map((d) => d.label);

        this.breakdownChart = new Chart(this.dom.breakdownCanvas, {
            type: 'bar',
            data: {
                labels,
                datasets: [
                    {
                        label: 'Toplanan Küre',
                        data: recent.map((d) => d.orbs),
                        backgroundColor: 'rgba(56, 189, 248, 0.78)',
                        borderColor: '#38BDF8',
                        borderWidth: 1.5,
                        borderRadius: 6,
                        yAxisID: 'yOrbs'
                    },
                    {
                        label: 'Harcanan Süre (sn)',
                        data: recent.map((d) => d.timeUsed),
                        type: 'line',
                        borderColor: '#A78BFA',
                        backgroundColor: 'rgba(167, 139, 250, 0.2)',
                        borderWidth: 2.5,
                        tension: 0.35,
                        pointRadius: 4,
                        pointBackgroundColor: '#FEE440',
                        yAxisID: 'yTime'
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            color: '#CBD5E1',
                            font: { family: 'Inter, sans-serif', size: 11 },
                            boxWidth: 12
                        }
                    },
                    tooltip: {
                        backgroundColor: 'rgba(10, 15, 31, 0.94)',
                        titleColor: '#FEE440',
                        bodyColor: '#F8FAFC',
                        borderColor: 'rgba(167, 139, 250, 0.45)',
                        borderWidth: 1,
                        padding: 10
                    }
                },
                scales: {
                    x: {
                        ticks: { color: '#94A3B8', font: { size: 10.5 } },
                        grid: { color: 'rgba(148, 163, 184, 0.1)' }
                    },
                    yOrbs: {
                        position: 'left',
                        beginAtZero: true,
                        max: 14,
                        ticks: { color: '#38BDF8', font: { size: 10.5 } },
                        grid: { color: 'rgba(148, 163, 184, 0.1)' }
                    },
                    yTime: {
                        position: 'right',
                        beginAtZero: true,
                        max: 110,
                        ticks: { color: '#A78BFA', font: { size: 10.5 } },
                        grid: { drawOnChartArea: false }
                    }
                }
            }
        });
    }

    resize() {
        this.primaryChart?.resize();
        this.breakdownChart?.resize();
    }
}
