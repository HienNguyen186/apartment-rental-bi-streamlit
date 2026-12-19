import { useEffect, useMemo, useState } from 'react';
import { Chart, Empty, Histogram, Note, Panel, Select, green, valueAxis } from './components';
import { fmt, mean, median, modelLabel, money, readData } from './data';

type Protocol = 'report' | 'nested';

interface PredictionSnapshot {
  protocol: 'report-holdout-36' | 'repository-oof-42';
  seed: number;
  trainCount: number;
  testCount: number;
  commit: string;
  rows: [number, number, number?][];
  models: Record<string, { predicted: number[]; mse: number; r2: number }>;
  excludedModels: string[];
}

type Point = { row: number; actual: number; predicted: number; residual: number; fold?: number };

function DiagnosticScatter({ rows, compare }: { rows: Point[]; compare: boolean }) {
  const title = compare ? 'Giá dự đoán so với giá thực tế' : 'Phần dư theo giá dự đoán';
  const maxRent = Math.max(...rows.flatMap(p => [p.actual, p.predicted]));
  const rentInterval = Math.max(1000, Math.ceil(maxRent / 5000) * 1000);
  const limit = rentInterval * 5;
  const maxResidual = Math.max(...rows.map(p => Math.abs(p.residual)));
  const residualInterval = Math.max(500, Math.ceil(maxResidual / 2000) * 500);
  const yLimit = residualInterval * 4;
  return <Chart title={title} height={305} options={{
    grid: { top: 14, right: 25, bottom: 48, left: 70 },
    xAxis: { ...valueAxis(compare ? 'Giá thực tế (USD)' : 'Giá dự đoán (USD)'), min: 0, max: limit, interval: rentInterval, axisLine: { onZero: false } },
    yAxis: { ...valueAxis(compare ? 'Giá dự đoán (USD)' : 'Phần dư (USD)'), min: compare ? 0 : -yLimit,
      max: compare ? limit : yLimit, interval: compare ? rentInterval : residualInterval * 2, axisLine: { onZero: false } },
    series: [
      { type: 'line', silent: true, symbol: 'none',
        lineStyle: { color: '#d0603a', type: 'dashed', width: 1.6 },
        data: compare ? [[0, 0], [limit, limit]] : [[0, 0], [limit, 0]],
      },
      { type: 'scatter', progressive: 0, symbolSize: 5,
        data: rows.map(p => compare ? [p.actual, p.predicted] : [p.predicted, p.residual]),
        itemStyle: { color: green, opacity: .4 },
        tooltip: { formatter: (e: { dataIndex: number }) => {
          const p = rows[e.dataIndex];
          return ['Dòng nguồn ' + fmt(p.row) + (p.fold ? ' · Fold ' + p.fold : ''), 'Giá thực tế ' + money(p.actual, 2),
            'Giá dự đoán ' + money(p.predicted, 2), 'Phần dư ' + fmt(p.residual, 2) + ' USD'].join('\n');
        } },
      },
    ],
  }} />;
}

export function PredictionDiagnostics({ protocol }: { protocol: Protocol }) {
  const isHoldout = protocol === 'report';
  const [data, setData] = useState<PredictionSnapshot>();
  const [error, setError] = useState(false);
  const [request, setRequest] = useState(0);
  const [model, setModel] = useState('Polynomial degree 3');
  const [fold, setFold] = useState('');

  useEffect(() => {
    let active = true;
    readData<PredictionSnapshot>(isHoldout ? 'holdout-diagnostics' : 'oof-diagnostics')
      .then(result => {
        if (result.protocol !== (isHoldout ? 'report-holdout-36' : 'repository-oof-42')
            || result.seed !== (isHoldout ? 36 : 42) || result.rows.length !== result.testCount
            || !Object.keys(result.models).length || Object.values(result.models).some(m => m.predicted.length !== result.rows.length)) {
          throw new Error('Dữ liệu chẩn đoán sai phiên bản hoặc không đủ cặp.');
        }
        if (active) setData(result);
      })
      .catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [request, isHoldout]);

  const names = ['Polynomial degree 3', 'OLS', 'Ridge', 'Lasso'].filter(name => data?.models[name]);
  const selected = data?.models[model] ? model : names[0];
  const pairs = useMemo<Point[]>(() => {
    if (!data || !selected) return [];
    return data.rows.flatMap(([row, actual, outerFold], i) => {
      if (fold && Number(fold) !== outerFold) return [];
      const predicted = data.models[selected].predicted[i];
      return [{ row, actual, predicted, residual: actual - predicted, fold: outerFold }];
    });
  }, [data, selected, fold]);

  if (!data) return <Panel title="Chẩn đoán dự báo trên tập kiểm tra" span={12}>
    {error ? <>
      <Empty title="Không tải được cặp dự đoán" message="Kiểm tra lại tệp chẩn đoán của giao thức đang chọn." />
      <button className="button" onClick={() => { setError(false); setRequest(v => v + 1); }}>Thử tải lại</button>
    </> : <div className="loading" role="status"><span>Đang tải cặp giá thực tế và dự đoán…</span><i /></div>}
  </Panel>;
  const residuals = pairs.map(p => p.residual);
  return <>
    <Panel title="Chẩn đoán dự báo trên tập kiểm tra" span={12}
      sub={fmt(pairs.length) + ' cặp giá · ' + (isHoldout ? 'tập kiểm tra 20%' : fold ? 'fold ngoài ' + fold : '5 fold ngoài') + ' · seed ' + data.seed + ' · commit ' + data.commit.slice(0, 7)}
      action={<div className="diagnostic-controls">
        <Select caption="Mô hình chẩn đoán" value={selected} options={names.map(name => [name, modelLabel(name)])} change={setModel} />
        {!isHoldout && <Select caption="Tập kiểm tra ngoài" value={fold} change={setFold}
          options={[['', 'Cả 5 fold'], ...['1', '2', '3', '4', '5'].map(f => [f, 'Fold ' + f] as [string, string])]} />}
      </div>}>
      <Note>{isHoldout ? 'MSE và R² trên tập kiểm tra khớp output của notebook gốc. MSE kiểm định chéo khớp số làm tròn trong Bảng 12.' :
        'MSE và R² của cả 20 lượt kiểm tra ngoài tái tạo khớp bảng kết quả đã lưu. Mỗi tin được dự đoán đúng một lần khi thuộc fold kiểm tra.'} Phần dư bằng giá thực tế trừ giá dự đoán.</Note>
      {!!data.excludedModels.length && <p className="footnote">{data.excludedModels.map(modelLabel).join(', ')} vẫn có kết quả tổng hợp trong báo cáo. Lần tái chạy chưa khớp các chỉ số kiểm tra đã lưu nên chưa có biểu đồ chẩn đoán cho mô hình này.</p>}
    </Panel>
    <Panel title="Giá dự đoán so với giá thực tế" sub="Mỗi điểm là một tin giữ lại. Đường chéo biểu thị dự đoán bằng giá thực tế." span={6}>
      <DiagnosticScatter rows={pairs} compare />
    </Panel>
    <Panel title="Phần dư theo giá dự đoán" sub="Điểm phía trên đường 0 là tin có giá thực tế cao hơn dự đoán." span={6}>
      <DiagnosticScatter rows={pairs} compare={false} />
    </Panel>
    <Panel title="Phân phối phần dư" sub={'Trung bình ' + fmt(mean(residuals), 2) + ' USD · Trung vị ' + fmt(median(residuals), 2) + ' USD'} span={12}>
      <Histogram title="Histogram phần dư trên tập kiểm tra" values={residuals} axisName="Phần dư (USD)" zero height={270} />
    </Panel>
  </>;
}

