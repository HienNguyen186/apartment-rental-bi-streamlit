import { useState } from 'react';
import { PredictionDiagnostics } from './diagnostics';
import { ArrowRight, Check, Circle, CircleDot } from 'lucide-react';
import { Bars, Chart, Empty, Note, Panel, Segments, Select, Table, green, valueAxis } from './components';
import { effectLabel, fmt, label, mean, median, modelLabel, money, numbers, pValue, percent, petLabels, type Effect, type Experiments, type Filters, type Row } from './data';

function Forest({ data }: { data: Effect[] }) {
  if (!data.length) return <Empty title="Không có hệ số trong chế độ này" message="Chọn chế độ hiển thị hệ số khác." />;
  const range = Math.ceil(Math.max(...data.flatMap(d => [Math.abs(d.lo), Math.abs(d.hi), Math.abs(d.m1)])) / 5) * 5;
  return <Chart title="Hệ số M2, khoảng tin cậy 95% và giá trị M1 để đối chiếu" height={data.length * 25 + 70} options={{
    grid: { left: 132, right: 30, top: 12, bottom: 50 },
    xAxis: { ...valueAxis('Chênh lệch giá thuê ước lượng (%)', v => v + '%'), min: -range, max: range },
    yAxis: { type: 'category', inverse: true, data: data.map(d => effectLabel(d.name)), axisLabel: { interval: 0 },
      axisTick: { show: false }, axisLine: { show: false } },
    series: [{
      type: 'custom', data: data.map((d, i) => [d.lo, d.hi, i]), encode: { x: [0, 1], y: 2 }, silent: true,
      renderItem: (_: unknown, api: {value(i: number): number; coord(v: number[]): number[]}) => {
        const a = api.coord([api.value(0), api.value(2)]), b = api.coord([api.value(1), api.value(2)]);
        return { type: 'line', shape: { x1: a[0], y1: a[1], x2: b[0], y2: b[1] },
          style: { stroke: '#8b92b0', lineWidth: 2 } };
      },
    }, {
      type: 'scatter', name: 'M2', symbolSize: 9,
      data: data.map((d, i) => ({ value: [d.m2, i], symbol: d.p2 < .05 ? 'circle' : 'emptyCircle',
        itemStyle: { color: d.p2 < .05 ? d.m2 > 0 ? green : '#d0603a' : '#646b88' } })),
      markLine: { silent: true, symbol: 'none', label: { show: false }, data: [{ xAxis: 0 }], lineStyle: { color: '#4f5675' } },
      tooltip: { formatter: (e: { dataIndex: number }) => {
        const d = data[e.dataIndex];
        return [effectLabel(d.name), 'M2 ' + percent(d.m2), 'KTC 95% ' + percent(d.lo) + ' đến ' + percent(d.hi),
          'p BH ' + pValue(d.p2), 'n = ' + fmt(d.n), 'M1 ' + percent(d.m1)].join('\n');
      } },
    }, {
      type: 'scatter', name: 'M1', symbol: 'diamond', symbolSize: 7,
      data: data.map((d, i) => [d.m1, i]), itemStyle: { color: '#e08a3c' },
      tooltip: { formatter: (e: { dataIndex: number }) => 'M1 · ' + effectLabel(data[e.dataIndex].name) + '\n' + percent(data[e.dataIndex].m1) },
    }],
  }} />;
}

function EffectTable({ rows }: { rows: Effect[] }) {
  return <Table headers={['Biến', 'Số tin trong mẫu', 'M1', 'M2', 'KTC 95% (M2)', 'p BH (M2)', 'FDR 5%']} rows={rows.map(d => [
    effectLabel(d.name), fmt(d.n), percent(d.m1), <b className={d.m2 > 0 ? 'positive' : 'negative'}>{percent(d.m2)}</b>,
    percent(d.lo) + ' đến ' + percent(d.hi), pValue(d.p2), d.p2 < .05 ? 'Có ý nghĩa' : 'Chưa đủ bằng chứng',
  ])} />;
}

export function Amenities({ rows, fields, experiments, filters, change }: {
  rows: Row[]; fields: string[]; experiments: Experiments; filters: Filters; change: (f: Filters) => void;
}) {
  const [effectView, setEffectView] = useState('supported');
  const [sort, setSort] = useState('count');
  const [areaAmenity, setAreaAmenity] = useState('am_parking');
  const strengths = experiments.effects.filter(d => !d.pet && (effectView === 'all' || d.p2 < .05));
  const desc = fields.map(key => {
    const subset = rows.filter(r => r[key] === 1), price = numbers(subset, 'price');
    return { key, n: subset.length, mean: mean(price), median: median(price) };
  }).sort((a, b) => sort === 'count' ? b.n - a.n : (b.median ?? 0) - (a.median ?? 0));
  const petEffects = experiments.effects.filter(d => d.pet);
  const areaCounts = new Map<string, { total: number; featured: number }>();
  for (const r of rows) {
    const code = String(r.state);
    const counts = areaCounts.get(code) ?? { total: 0, featured: 0 };
    counts.total++;
    counts.featured += Number(r[areaAmenity]);
    areaCounts.set(code, counts);
  }
  const petRows = Object.entries(petLabels).map(([key, name]) => {
    const subset = rows.filter(r => r._pet === key), effect = petEffects.find(p => effectLabel(p.name) === name);
    return [name, fmt(subset.length), money(median(numbers(subset, 'price')), 0), effect ? percent(effect.m2) : 'Tham chiếu',
      effect ? percent(effect.lo) + ' đến ' + percent(effect.hi) : '—', effect ? pValue(effect.p2) : '—',
      effect ? effect.p2 < .05 ? 'Có ý nghĩa' : 'Chưa đủ bằng chứng' : 'Nhóm gốc'];
  });
  return <div className="grid">
    <Panel title="Hệ số thay đổi khi kiểm soát vị trí chi tiết hơn" sub="Từ hiệu ứng cố định theo bang (M1) sang thành phố (M2)." span={4}>
      <div className="effect-summary">
        {['Elevator', 'Wood Floors', 'Gym'].map(name => {
          const e = experiments.effects.find(d => d.name === name)!;
          return <div key={name}><span>{effectLabel(name)}</span><b>{percent(e.m1)}</b><ArrowRight size={14} /><strong>{percent(e.m2)}</strong></div>;
        })}
      </div>
      <Note>Cả hai mô hình kiểm soát diện tích. Khi kiểm soát vị trí chi tiết hơn, ba mức chênh lệch giảm. M2 vẫn chịu ảnh hưởng của khác biệt trong cùng thành phố và các yếu tố chưa đo.</Note>
      <p className="footnote">Trong báo cáo dùng 9.760 tin, thang máy có hệ số +17,3% ở M1 và +12,7% ở M2. Biểu đồ dùng kết quả từ 9.762 tin trong repository với KTC và p-value tương ứng.</p>
    </Panel>
    <Panel title="Tiện nghi và giá thuê sau kiểm soát" sub="M2 hiệu ứng cố định theo thành phố · 9.762 tin · KTC 95% theo cụm thành phố." span={8}
      action={<Segments options={ [['supported', 'FDR < 5%'], ['all', 'Tất cả hệ số']] } value={effectView} change={setEffectView} name="Hiển thị hệ số" />}>
      <div className="effect-legend"><span><CircleDot size={13} /> M2</span><span><Circle size={12} /> Chưa đủ bằng chứng</span><span><i className="diamond" /> M1</span></div>
      <Forest data={strengths} />
      <p className="footnote">Hệ số ước lượng trên toàn bộ mẫu. Bộ lọc chỉ áp dụng cho bảng mô tả và phân bố theo bang.</p>
    </Panel>
    <Panel title="Độ phổ biến của tiện nghi" sub="Chọn tiện nghi để lọc phần thống kê mô tả." span={6}
      action={<Select caption="Sắp xếp theo" value={sort} change={setSort} options={ [['count','Số tin'],['median','Giá thuê trung vị']] } />}>
      {rows.length ? <Table className="tall-table" headers={['Tiện nghi', 'Số tin', 'Tỷ lệ', 'Giá thuê trung bình', 'Giá thuê trung vị']} rows={desc.map(d => [
        <button className="text-button" onClick={() => change({ ...filters, amenity: filters.amenity === d.key ? '' : d.key })}>{label(d.key)}</button>,
        fmt(d.n), fmt(d.n / rows.length * 100, 1) + '%', money(d.mean), money(d.median),
      ])} /> : <Empty />}
    </Panel>
    <Panel title="Tỷ lệ tiện nghi theo bang" sub="Các bang có tỷ lệ cao nhất trong nhóm đủ ≥30 tin." span={6}
      action={<Select caption="Tiện nghi" value={areaAmenity} change={setAreaAmenity} options={fields.map(k => [k, label(k)])} />}>
      <Bars items={[...areaCounts].filter(([, n]) => n.total >= 30).map(([key, n]) =>
        ({ key, name: key, value: n.featured / n.total * 100, note: fmt(n.featured) + ' / ' + fmt(n.total) }))
        .sort((a, b) => b.value - a.value).slice(0, 10)} max={100} format={v => fmt(v, 1) + '%'}
        click={key => change({ ...filters, state: key, city: '' })} />
    </Panel>
    <Panel title="Chính sách thú cưng và giá thuê" sub="Số tin và giá trung vị theo bộ lọc, kèm đối chiếu M2 trên toàn mẫu." span={12}>
      <Table headers={['Chính sách', 'Số tin đang xét', 'Giá thuê trung vị', 'M2', 'KTC 95% (M2)', 'p BH (M2)', 'FDR 5%']} rows={petRows} />
      <Note>Nhóm cho nuôi cả chó và mèo có giá cao hơn 2,2% sau kiểm soát, với ý nghĩa thống kê. Hai nhóm chỉ cho nuôi một loại chưa đủ bằng chứng. Nhóm gốc gồm tin cấm nuôi hoặc không ghi chính sách.</Note>
    </Panel>
    <Panel title="Đối chiếu phiên bản báo cáo" sub="Một số kết quả từ mô hình dùng 9.760 tin · Bảng 10 của báo cáo." span={12}>
      <Table headers={['Biến', 'M1 báo cáo', 'M2 báo cáo', 'KTC 95% M2 báo cáo', 'p BH M2 báo cáo']} rows={[
        ['Thang máy', '+17,3%', '+12,7%', '+8,0% đến +17,5%', '< 0,001'],
        ['Internet', '+5,2%', '+6,7%', '+3,9% đến +9,6%', '< 0,001'],
        ['Sàn gỗ', '+9,7%', '+6,4%', '+2,4% đến +10,5%', '0,006'],
        ['Phòng tập', '+7,6%', '+4,4%', '+1,8% đến +7,0%', '0,004'],
        ['Bồn tắm nước nóng', '+3,1%', '+4,0%', '+1,2% đến +6,8%', '0,012'],
        ['Hồ bơi', '+1,4%', '+2,8%', '+0,9% đến +4,9%', '0,012'],
        ['Chỗ đỗ xe', '+3,2%', '+2,1%', '+0,4% đến +3,9%', '0,030'],
        ['Sân chơi', '—', '−10,3%', '—', '< 0,001'],
        ['Sân tennis', '—', '−4,8%', '—', '0,004'],
        ['Điều hòa', '—', '−4,7%', '—', '0,007'],
        ['Tủ lạnh', '—', '−4,4%', '—', '0,030'],
        ['Cả chó và mèo', '+2,3%', '+2,2%', '+0,5% đến +3,9%', '0,027'],
        ['Chỉ chó', '+2,1%', '+2,4%', '—', '0,386'],
        ['Chỉ mèo', '—', '−1,8%', '—', '0,316'],
      ]} />
      <p className="footnote">Dấu gạch ngang đánh dấu ô thiếu trong bảng báo cáo đã trích xuất. Biểu đồ dùng đủ các hệ số từ bản notebook mới hơn.</p>
    </Panel>
    <Panel title="Chi tiết hệ số" sub="Toàn bộ 26 biến được kiểm định · p-value M2 hiệu chỉnh theo Benjamini–Hochberg." span={12}>
      <EffectTable rows={experiments.effects} />
    </Panel>
  </div>;
}

const reported = [
  { name: 'OLS', cv: 201004, mse: 185667, r2: .717, n: 2, k: 4 },
  { name: 'Ridge', cv: 201136, mse: 185788, r2: .717, n: 2, k: 4 },
  { name: 'Lasso', cv: 200619, mse: 185381, r2: .718, n: 2, k: 4 },
  { name: 'Polynomial degree 3', cv: 191313, mse: 179460, r2: .727, n: 2, k: 2 },
];
const stages = [
  ['Dữ liệu đầu vào', 'Notebook repository đọc 9.762 dòng từ data_final.csv. Thí nghiệm chia 80/20 trong báo cáo dùng bảng đặc trưng 9.769 dòng của phiên bản trước.'],
  ['Tiền xử lý', 'Các notebook tiền xử lý chuẩn hóa địa danh, kiểm tra tọa độ và các trường cấu trúc. Biến mục tiêu là log giá thuê tháng.'],
  ['Tạo đặc trưng', 'Mô hình dùng sáu biến số và 33 cờ nhị phân. Sáu biến số gồm log diện tích, số phòng ngủ, số phòng tắm, tháng, city_n và loc_te.'],
  ['Mã hóa vị trí', 'loc_te là trung bình log giá/ft² theo thành phố trên tập huấn luyện. Leave-one-out bỏ tin đang xét khi tính trung bình huấn luyện. Thành phố ít hoặc chưa có tin dùng k thành phố lân cận đủ mẫu theo khoảng cách Haversine.'],
  ['Chia tập huấn luyện và kiểm tra', 'Báo cáo chia ngẫu nhiên 80/20 với seed 36. Thí nghiệm repository lần lượt giữ lại từng fold trong 5 fold ngoài với seed 42.'],
  ['Kiểm định chéo', 'Năm fold trong đánh giá n và k thuộc {2, 3, 4, 5}. Bộ mã hóa được huấn luyện trong phần train của từng fold.'],
  ['Huấn luyện mô hình', 'OLS, Ridge (L2), Lasso (L1) và hồi quy đa thức bậc 3. Đa thức mở rộng từ sáu biến số đã chuẩn hóa. Các biến nhị phân được giữ nguyên.'],
  ['Dự đoán', 'Đưa dự đoán về USD bằng hàm mũ và hệ số hiệu chỉnh Duan ước lượng từ phần dư trên tập huấn luyện.'],
  ['Đánh giá', 'So sánh MSE (USD²) và R² trên dữ liệu giữ lại. Kiểm định chéo lồng nhau lấy trung bình kết quả của năm fold ngoài.'],
];

export function MachineLearning({ experiments }: { experiments: Experiments }) {
  const [protocol, setProtocol] = useState('report');
  const [stage, setStage] = useState(0);
  const [foldModel, setModel] = useState('Polynomial degree 3');
  const modelOrder = reported.map(m => m.name);
  const nested = [...experiments.models].sort((a, b) => modelOrder.indexOf(a.name) - modelOrder.indexOf(b.name));
  const onReport = protocol === 'report';
  const result = onReport ? reported : nested;
  const best = result.find(x => x.name === 'Polynomial degree 3')!;
  const ols = result.find(x => x.name === 'OLS')!;
  const drop = (ols.mse - best.mse) / ols.mse * 100;
  const stats = nested.find(x => x.name === foldModel);
  return <div className="grid">
    <section className="model-hero">
      <div><span className="hero-label"><Check size={14} /> MSE thấp nhất trong thí nghiệm</span><h2>Đa thức bậc 3</h2>
        <p>{fmt(drop, 1)}% giảm MSE so với OLS {onReport ? 'trên tập kiểm tra của báo cáo' : 'qua các fold ngoài của repository'}.</p>
        <Segments options={ [['report','Báo cáo · seed 36'], ['nested','Repository · seed 42']] } value={protocol} change={setProtocol} name="Giao thức đánh giá mô hình" /></div>
      <dl><div><dt>{onReport ? 'R² kiểm tra' : 'R² trung bình ngoài'}</dt><dd>{fmt(best.r2, onReport ? 3 : 4)}</dd></div>
        <div><dt>{onReport ? 'MSE kiểm tra' : 'MSE trung bình ngoài'}</dt><dd>{fmt(best.mse)} <small>USD²</small></dd></div>
        {onReport && <div><dt>MSE CV</dt><dd>{fmt(reported[3].cv)} <small>USD²</small></dd></div>}</dl>
    </section>
    <Panel title="Quy trình dự báo" sub="Chọn một bước để xem cách thực hiện." span={4} className="pipeline-panel">
      <div className="pipeline">{stages.map(([name], i) => <button key={name} onClick={() => setStage(i)} aria-pressed={i === stage}>
        {name}{i < stages.length - 1 && <ArrowRight size={13} />}</button>)}</div>
      <div className="pipeline-detail"><b>{stages[stage][0]}</b><p>{stages[stage][1]}</p></div>
    </Panel>
    <Panel title="So sánh mô hình" sub={onReport ? 'Bảng 12 của báo cáo · 7.815 tin huấn luyện / 1.954 tin kiểm tra · 5 fold CV trong tập huấn luyện.' :
      'Notebook repository · kiểm định chéo lồng nhau 5×5 · lấy trung bình các fold ngoài.'} span={8}>
      {onReport ? <Table headers={['Mô hình', '(n, k) đã chọn', 'MSE CV (USD²)', 'MSE kiểm tra (USD²)', 'R² kiểm tra']} rows={reported.map(m =>
        [modelLabel(m.name), '(' + m.n + ', ' + m.k + ')', fmt(m.cv), fmt(m.mse), fmt(m.r2, 3)])} /> :
        <Table headers={['Mô hình', 'MSE trung bình (USD²)', 'Độ lệch chuẩn MSE', 'R² trung bình', 'Độ lệch chuẩn R²']} rows={nested.map(m =>
          [modelLabel(m.name), fmt(m.mse), fmt(m.sd), fmt(m.r2, 4), fmt(m.r2sd, 4)])} />}
      <Note>Ridge và Lasso cho kết quả gần OLS trong cả hai giao thức. Mức cải thiện của đa thức bậc 3 phụ thuộc thí nghiệm và cách chia dữ liệu.</Note>
    </Panel>
    {[
      { title: onReport ? 'R² trên tập kiểm tra' : 'R² trung bình qua các fold ngoài', items: result.map(m => ({ key: m.name, name: modelLabel(m.name), value: m.r2 })), max: 1, format: (v: number) => fmt(v, 3) },
      { title: onReport ? 'MSE trên tập kiểm tra' : 'MSE trung bình qua các fold ngoài', items: result.map(m => ({ key: m.name, name: modelLabel(m.name), value: m.mse })), max: 220000, format: fmt },
      ...(onReport ? [{ title: 'MSE qua kiểm định chéo', items: reported.map(m => ({ key: m.name, name: modelLabel(m.name), value: m.cv })), max: 220000, format: fmt }] : []),
    ].map(p => <Panel key={p.title} title={p.title} span={onReport ? 4 : 6} sub={p.max === 1 ? 'Càng cao càng tốt · thang 0–1' : 'Càng thấp càng tốt · USD²'}>
      <Bars items={p.items} max={p.max} format={p.format} className="model-bars" />
    </Panel>)}
    {!onReport && <Panel title="Kết quả từng fold ngoài" span={12} sub="Chỉ số đã lưu và tham số mã hóa vị trí theo từng fold."
      action={<Select caption="Mô hình" options={modelOrder.map(m => [m, modelLabel(m)])} value={foldModel} change={setModel} />}>
      <Table headers={['Fold', 'n', 'k', 'MSE (USD²)', 'R²']} rows={(stats?.folds ?? []).map(f => [f.fold, f.n, f.k, fmt(f.mse), fmt(f.r2, 4)])} />
    </Panel>}
    <PredictionDiagnostics key={protocol} protocol={onReport ? 'report' : 'nested'} />
    {!onReport && <Panel title="Hình đối chiếu từ notebook" span={12}>
      <details className="method"><summary>Xem hình phân phối ngoài fold đã lưu trong repository</summary>
        <img src={import.meta.env.BASE_URL + 'data/oof-distribution.png'}
          alt="Hình gốc so sánh phân phối giá thực tế và giá dự đoán của bốn mô hình trên các fold ngoài" /></details>
      </Panel>}
  </div>;
}

