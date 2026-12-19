import { useMemo, useState } from 'react';
import { Building2, CircleDollarSign, Globe2, Landmark, Maximize, MoveUpRight, Scale } from 'lucide-react';
import { Bars, Chart, Empty, Histogram, Interpretation, Note, Panel, Scatter, Segments, Select, Table, green, valueAxis } from './components';
import { fmt, group, label, locations, mean, median, money, numbers, pearson, quantile, ranks, sorted, states, type Row } from './data';

export function Overview({ rows, amenities, selectState, selectListing }: {
  rows: Row[]; amenities: string[]; selectState: (key: string) => void; selectListing: (id: number) => void;
}) {
  const [scale, setScale] = useState('linear');
  const [characteristic, setCharacteristic] = useState('bedrooms');
  const price = numbers(rows, 'price'), area = numbers(rows, 'square_feet');
  const prices = { mean: mean(price), median: median(price) };
  const stateStats = locations(rows, 'state').sort((a, b) => b.n - a.n);
  const cards = [
    ['Tổng số tin', fmt(rows.length), 'Mẫu đã làm sạch', Building2],
    ['Giá thuê trung bình', money(prices.mean), 'USD/tháng', CircleDollarSign],
    ['Giá thuê trung vị', money(prices.median, prices.median !== null && prices.median % 1 !== 0 ? 2 : 0), 'USD/tháng', Scale],
    ['Diện tích trung vị', fmt(median(area), median(area) !== null && median(area)! % 1 !== 0 ? 1 : 0), 'Đơn vị ft²', Maximize],
    ['Thành phố', fmt(group(rows, 'city_key').size), 'Cặp thành phố–bang', Globe2],
    ['Bang và DC', fmt(stateStats.length), 'Gồm Washington, DC', Landmark],
  ] as const;
  const missingAmenities = rows.filter(r => r.has_amenities === 0).length;
  const missingPets = rows.filter(r => r._pet === 'none').length;
  const rho = pearson(area, price);
  const descriptiveGap = prices.mean !== null && prices.median !== null ? prices.mean - prices.median : null;
  return <>
    <div className="kpis">{cards.map(([name, value, sub, Icon]) => <div className="kpi" key={name}>
      <div className="kpi-heading"><span>{name}</span><Icon size={16} /></div>
      <strong>{value}</strong><small>{sub}</small>
    </div>)}</div>
    <div className="grid">
      {rows.length > 0 && <section className="insight-band vertical">
        <div className="insight-heading"><MoveUpRight size={17} /><h2>Phát hiện chính</h2></div>
        <div><strong>{descriptiveGap && descriptiveGap > 0 ? 'Giá thuê có đuôi bên phải' : 'Phân phối giá thuê'}</strong>
          <p>Giá thuê trung bình {money(prices.mean)} và trung vị {money(prices.median, 2)}.</p></div>
        <div><strong>Mức độ tập trung</strong><p>{stateStats[0] && states[stateStats[0].key]} chiếm {fmt(stateStats[0] ? stateStats[0].n / rows.length * 100 : 0, 1)}% số tin đang xét.</p></div>
        <div><strong>Diện tích và giá chào thuê</strong><p>{rho === null ? 'Dữ liệu không đủ biến thiên để tính Pearson.' : 'Pearson r = ' + fmt(rho, 2) + ' giữa diện tích và giá thuê trong tập đang lọc.'}</p></div>
      </section>}
      <Panel title="Phân phối giá thuê" sub="Giá chào thuê theo tháng trong các tin đang chọn." span={8}
        action={<Segments options={ [['linear', 'Tuyến tính'], ['log', 'Log']] } value={scale} change={setScale} name="Thang đo giá thuê" />}>
        <Histogram values={price} title="Histogram giá thuê có trung bình và trung vị" dollars mark log={scale === 'log'} height={267} />
      </Panel>
      <Panel title="Số tin theo bang" sub="10 bang nhiều tin nhất. Chọn một dòng để lọc." span={4}>
        <Bars items={stateStats.slice(0, 10).map(g => ({ key: g.key, name: states[g.key] ?? g.key, value: g.n }))} click={selectState} />
      </Panel>
      <Panel title="Giá thuê theo diện tích" sub="Mỗi điểm là một tin đăng. Chọn điểm để xem chi tiết." span={8}>
        <Scatter title="Giá thuê theo diện tích sàn" rows={rows} x="square_feet" select={selectListing} />
      </Panel>
      <Panel title="Đặc điểm căn hộ" sub="Số tin theo đặc điểm căn hộ." span={5}
        action={<Select caption="Đặc điểm" value={characteristic} change={setCharacteristic} options={
          [['bedrooms','Phòng ngủ'],['bathrooms','Phòng tắm'],['square_feet','Diện tích sàn']] } />}>
        {characteristic === 'square_feet' ? <Histogram title="Phân phối diện tích sàn theo ft²" values={area} /> :
          <Bars items={Array.from(group(rows, characteristic), ([key, r]) =>
            ({ key, name: key === '0' && characteristic === 'bedrooms' ? 'Studio' : key, value: r.length })).sort((a, b) => +a.key - +b.key)} />}
      </Panel>
      <Panel title="Thành phần dữ liệu" sub="Độ đầy đủ của dữ liệu dùng để so sánh căn hộ." span={7}>
        <Table headers={['Nhóm trường', 'Độ phủ', 'Số tin đang xét', 'Ghi chú']} rows={[
          ['Giá thuê và diện tích', 'Đầy đủ', fmt(rows.length), 'Mẫu đã làm sạch có giá thuê và diện tích sàn'],
          ['Tọa độ', 'Đầy đủ', fmt(rows.length), 'Vĩ độ và kinh độ lấy từ hồ sơ tin'],
          ['Tiện nghi', amenities.length + ' biến chỉ báo', fmt(missingAmenities), 'Tin không liệt kê tiện nghi'],
          ['Chính sách thú cưng', 'Bốn nhóm mã hóa', fmt(missingPets), 'Nhóm cấm nuôi hoặc không ghi'],
        ]} />
      </Panel>
    </div>
  </>;
}

const matrixFields = ['price', 'square_feet', 'bedrooms', 'bathrooms', 'num_amenities', 'price_per_sqft'];
const shortLabels = ['Giá thuê', 'Diện tích', 'Phòng ngủ', 'Phòng tắm', 'Tiện nghi', 'Giá / ft²'];

export function Statistics({ rows }: { rows: Row[] }) {
  const [metric, setMetric] = useState('pearson');
  const [shape, setShape] = useState('linear');
  const [relation, setRelation] = useState('square_feet');
  const [spread, setSpread] = useState('box');
  const matrix = useMemo(() => {
    const columns = matrixFields.map(k => numbers(rows, k)).map(v => metric === 'spearman' ? ranks(v) : v);
    return columns.flatMap((x, i) => columns.flatMap((y, j) => {
      const r = pearson(x, y);
      return r === null ? [] : [[i, j, +r.toFixed(3)]];
    }));
  }, [rows, metric]);
  const price = numbers(rows, 'price');
  const quantiles = (values: number[]) => {
    const ordered = sorted(values);
    const [q1, q2, q3] = [.25, .5, .75].map(q => quantile(ordered, q)!);
    const iqr = q3 - q1;
    return [ordered.find(n => n >= q1 - 1.5 * iqr)!, q1, q2, q3, ordered.slice().reverse().find(n => n <= q3 + 1.5 * iqr)!];
  };
  const groups = useMemo(() => [...group(rows, 'bedrooms')].sort(([a], [b]) => +a - +b), [rows]);
  const boxes = groups.map(([, g]) => quantiles(numbers(g, 'price')));
  const densities = useMemo(() => spread === 'box' ? [] : groups.map(([, g]) => {
    const v = sorted(numbers(g, 'price'));
    const center = mean(v)!;
    const sd = Math.sqrt(v.reduce((sum, n) => sum + (n - center) ** 2, 0) / v.length);
    const bandwidth = Math.max(1, 1.06 * sd * v.length ** (-.2));
    const lo = v[0], hi = v.at(-1)!;
    return Array.from({ length: 49 }, (_, i) => {
      const y = lo + (hi - lo || 1) * i / 48;
      return [y, v.reduce((sum, n) => sum + Math.exp(-.5 * ((n - y) / bandwidth) ** 2), 0) /
        (v.length * bandwidth * Math.sqrt(2 * Math.PI))];
    });
  }), [groups, spread]);
  const maxDensity = Math.max(...densities.flatMap(d => d.map(([, density]) => density)), .00001);
  return <div className="grid">
    <Panel title="Độ phù hợp của mô hình thống kê" span={12} sub="Hồi quy log giá với hiệu ứng cố định · notebook repository, toàn bộ mẫu đã làm sạch.">
      <Table headers={['Mô hình', 'Hiệu ứng cố định vị trí', 'R²', 'R² hiệu chỉnh', 'Số tin', 'Số tham số']} rows={[
        ['M1', 'Bang', '0,654', '0,651', '9.762', '97'], ['M2', 'Nhóm thành phố', '0,748', '0,741', '9.762', '277'],
      ]} />
      <details className="method"><summary>Một số hệ số cấu trúc của M2 và khoảng tin cậy 95%</summary>
        <Table headers={['Biến', 'Ước lượng', 'KTC 95%', 'Nhóm tham chiếu']} rows={[
          ['Log diện tích', 'Độ co giãn 0,420', '0,387 đến 0,453', 'Biến liên tục trên thang log–log'],
          ['2 phòng tắm', '+12.029%', '+9.329% to +14.795%', '1 phòng tắm'],
          ['3 phòng tắm', '+27.363%', '+19.731% to +35.482%', '1 phòng tắm'],
          ['2 phòng ngủ', '−0.982%', '−8.047% to +6.626%', 'Studio'],
        ]} />
      </details>
      <Note>Cả hai mô hình kiểm soát log diện tích, nhóm số phòng ngủ và phòng tắm, tiện nghi, chính sách thú cưng, ảnh, nguồn và tháng đăng. Xem KTC 95% theo cụm thành phố ở trang Tiện nghi &amp; thú cưng. Với 9.760 tin trong báo cáo, R² của M1/M2 lần lượt là 0,656 và 0,750.</Note>
      <Interpretation observe="M2 giải thích nhiều biến thiên log giá hơn trong mẫu ước lượng." meaning="Hiệu ứng theo nhóm thành phố thể hiện khác biệt địa lý chi tiết hơn."
        limit="R² ở đây đo độ phù hợp trên mẫu ước lượng. Trang Học máy đánh giá dự báo bằng USD trên dữ liệu giữ lại." />
    </Panel>
    <Panel title="Ma trận tương quan" span={6} sub="Tương quan từng cặp biến trong các tin đang chọn."
      action={<Segments options={ [['pearson', 'Pearson'], ['spearman', 'Spearman']] } value={metric} change={setMetric} name="Phương pháp tương quan" />}>
      {matrix.length ? <Chart title={'Ma trận tương quan ' + (metric === 'pearson' ? 'Pearson' : 'Spearman')} height={338} options={{
        grid: { left: 87, right: 22, top: 29, bottom: 50 },
        xAxis: { type: 'category', data: shortLabels, position: 'top', axisLabel: { interval: 0 }, axisTick: { show: false }, axisLine: { show: false } },
        yAxis: { type: 'category', data: shortLabels, inverse: true, axisTick: { show: false }, axisLine: { show: false } },
        visualMap: { min: -1, max: 1, orient: 'horizontal', left: 'center', bottom: 2, calculable: false,
          inRange: { color: ['#f3c2a8', '#f7f7fb', '#5a6be0'] }, text: ['+1', '−1'] },
        series: [{ type: 'heatmap', data: matrix, label: { show: true, color: '#1a1f3d',
          formatter: (e: { value: number[] }) => fmt(e.value[2], 2) }, itemStyle: { borderColor: '#fff', borderWidth: 2 },
          tooltip: { formatter: (e: { value: number[] }) =>
            shortLabels[e.value[0]] + ' × ' + shortLabels[e.value[1]] + '\n' + fmt(e.value[2], 3) },
        }],
      }} /> : <Empty title="Không tính được tương quan" message="Cần ít nhất hai quan sát và dữ liệu có biến thiên." />}
      <Interpretation observe="Hệ số nằm trong khoảng −1 đến +1." meaning={metric === 'pearson' ? 'Pearson đo mối liên hệ tuyến tính.' : 'Spearman đo mối liên hệ đơn điệu dựa trên thứ hạng.'}
        limit="Tương quan từng cặp chưa kiểm soát vị trí và các yếu tố khác." />
    </Panel>
    <Panel title="Giá thuê và cấu trúc căn hộ" span={6} sub="So sánh giá thuê theo diện tích, số phòng ngủ hoặc số phòng tắm."
      action={<Select caption="Trục ngang" value={relation} change={setRelation}
        options={ [['square_feet','Diện tích sàn'], ['bedrooms','Phòng ngủ'], ['bathrooms','Phòng tắm']] } />}>
      <Scatter rows={rows} x={relation} title={'Giá thuê theo ' + label(relation)} height={338} />
      <Interpretation observe="Quan sát độ phân tán và các cụm theo trục ngang." meaning="Căn hộ có cấu trúc tương tự vẫn có thể chênh lệch lớn về giá."
        limit="Mẫu gồm nhiều thành phố và nguồn tin." />
    </Panel>
    <Panel title="Độ phân tán giá thuê theo số phòng ngủ" span={7}
      sub={spread === 'box' ? 'Trung vị, tứ phân vị và râu Tukey ở ngưỡng 1,5 × IQR.' : 'Ước lượng mật độ Gaussian trong khoảng giá quan sát.'}
      action={<Segments options={ [['box','Hộp'],['violin','Violin']] } value={spread} change={setSpread} name="Biểu đồ phân tán giá" />}>
      {groups.length ? <Chart title={(spread === 'box' ? 'Biểu đồ hộp' : 'Biểu đồ violin') + ' giá thuê theo số phòng ngủ'} height={248} options={{
        grid: { left: 60, right: 20, top: 14, bottom: 42 },
        xAxis: { type: 'category', data: groups.map(([k]) => k === '0' ? 'Studio' : k + ' phòng') },
        yAxis: valueAxis('', n => money(n)),
        series: spread === 'box' ? [{ type: 'boxplot', data: boxes, itemStyle: { color: '#dfe3fb', borderColor: green },
          tooltip: { formatter: (e: { dataIndex: number }) => {
            const i = e.dataIndex;
            return label('bedrooms') + ': ' + groups[i][0] + '\nn = ' + fmt(groups[i][1].length) + '\nTrung vị ' + money(boxes[i][2], 2) +
              '\nQ1 ' + money(boxes[i][1], 2) + ' · Q3 ' + money(boxes[i][3], 2);
          } } }] : [{
          type: 'custom', data: densities.map((d, i) => [i, d[0][0], d.at(-1)![0]]), encode: { x: 0, y: [1, 2] },
          renderItem: (e: { dataIndex: number }, api: { coord: (v: number[]) => number[]; size: (v: number[]) => number[] }) => {
            const i = e.dataIndex, width = api.size([1, 0])[0] * .45;
            const side = (sign: number) => densities[i].map(([y, density]) => {
              const [px, py] = api.coord([i, y]);
              return [px + sign * width * density / maxDensity, py];
            });
            return { type: 'polygon', shape: { points: [...side(-1), ...side(1).reverse()] },
              style: { fill: '#c2c9f7', stroke: green, lineWidth: 1 } };
          },
          tooltip: { formatter: (e: { dataIndex: number }) => {
            const i = e.dataIndex;
            return 'Phòng ngủ ' + groups[i][0] + '\nn = ' + fmt(groups[i][1].length) + '\nTrung vị ' + money(boxes[i][2], 2);
          } },
        }],
      }} /> : <Empty />}
      <Interpretation observe={spread === 'box' ? 'Chiều cao hộp bao phủ 50% mức giá ở giữa.' : 'Đoạn rộng hơn cho thấy mật độ giá ước lượng cao hơn.'} meaning="Các vùng chồng lấn cho thấy những khoảng giá tương đồng giữa các nhóm."
        limit={spread === 'box' ? 'Các giá trị ngoài râu vẫn nằm trong dữ liệu.' : 'Hình dạng mật độ phụ thuộc số tin và độ rộng làm trơn.'} />
    </Panel>
    <Panel title="Phân phối giá thuê" span={5} sub="Đối chiếu phân phối trên thang USD và thang log."
      action={<Segments options={ [['linear', 'Tuyến tính'], ['log', 'Log']] } value={shape} change={setShape} name="Thang đo phân phối" />}>
      <Histogram values={price} title="Phân phối giá thuê" log={shape === 'log'} dollars mark />
      <Interpretation observe="Các đường trung bình và trung vị đánh dấu hai thước đo xu hướng trung tâm." meaning="Thang log giãn vùng giá thấp và nén vùng giá cao."
        limit="Các khoảng giá mô tả tập tin đang chọn trong kỳ quan sát." />
    </Panel>
  </div>;
}

