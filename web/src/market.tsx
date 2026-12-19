import { useMemo, useState } from 'react';
import { MapPin, ArrowDownRight } from 'lucide-react';
import { feature } from 'topojson-client';
import atlas from 'us-atlas/states-10m.json';
import { Bars, Chart, Empty, Histogram, Note, Panel, Segments, Select, Table, registerMap } from './components';
import { cityLabel, cityOnly, fmt, group, locations, mean, money, states, stateByName, type Filters, type Row } from './data';

const geography = feature(atlas as never, atlas.objects.states as never) as unknown as {
  type: 'FeatureCollection'; features: { properties: { name: string }; geometry: { coordinates: unknown } }[];
};
const mainlandNames = Object.values(states).filter(s => s !== 'Alaska' && s !== 'Hawaii');
for (const [name, includes] of [['mainland', mainlandNames], ['AK', ['Alaska']], ['HI', ['Hawaii']]] as const) {
  const features = geography.features.filter(f => (includes as readonly string[]).includes(f.properties.name));
  if (name === 'AK') {
    // Keep the Aleutian chain continuous where it crosses the antimeridian.
    const wrap = (v: unknown): unknown => Array.isArray(v) ? typeof v[0] === 'number'
      ? [v[0] > 0 ? v[0] - 360 : v[0], v[1]] : v.map(wrap) : v;
    for (const f of features) f.geometry.coordinates = wrap(f.geometry.coordinates);
  }
  registerMap(name, { ...geography, features } as unknown as Parameters<typeof registerMap>[1]);
}

const mapMetrics = [
  ['points', 'Vị trí tin'], ['n', 'Số tin'], ['avg', 'Giá thuê TB'], ['sqft', 'Giá / ft²'],
] as [string, string][];
const measures = [
  ['avg', 'Giá thuê trung bình theo bang'], ['median', 'Giá thuê trung vị theo bang'], ['sqft', 'Giá / ft² theo bang'],
  ['city', 'Số tin theo thành phố'], ['n', 'Số tin theo bang'],
] as [string, string][];
const shades = ['#e6e9f8', '#cdd3f8', '#9eaaf0', '#6b7cf0', '#4255d4', '#263394'];

export function Market({ rows, filters, selectState, selectCity, selectListing, openExplorer }:
  { rows: Row[]; filters: Filters; selectState: (s: string) => void; selectCity: (s: string) => void;
    selectListing: (id: number) => void; openExplorer: () => void }) {
  const [mode, setMode] = useState('points');
  const [ranking, setRanking] = useState('avg');
  const [area, setArea] = useState('mainland');
  const [bed, setBed] = useState('');
  const [scoreLevel, setLevel] = useState('state');
  const geoArea = filters.state === 'AK' || filters.state === 'HI' ? filters.state : area;
  const byState = useMemo(() => locations(rows, 'state'), [rows]);
  const byCity = useMemo(() => locations(rows, 'city_key'), [rows]);
  const stateLookup = new Map(byState.map(r => [r.key, r]));
  const isRegion = (s: string) => geoArea === 'mainland' ? s !== 'AK' && s !== 'HI' : s === geoArea;
  const plotting = rows.filter(r => isRegion(String(r.state)) && typeof r.latitude === 'number' && typeof r.longitude === 'number');
  const value = (x: typeof byState[number]) => mode === 'avg' ? x.avg : mode === 'sqft' ? x.sqft : x.n;
  const mapFormat = (n: number) => mode === 'avg' ? money(n, 0) : mode === 'sqft' ? money(n, 2) : fmt(n);
  const qualified = byState.filter(x => isRegion(x.key) && (mode === 'n' || x.n >= 30));
  const cityView = !!filters.state && !filters.city;
  const qualifiedCities = byCity.filter(x => x.n >= (mode === 'n' ? 1 : 20));
  const top = Math.max(...(cityView ? qualifiedCities : qualified).map(value), 1);
  const light = (x: typeof byState[number] | undefined) => !x ? '#e9ebf2' :
    mode === 'points' || cityView ? '#e3e6f6' : mode !== 'n' && x.n < 30 ? '#e9ebf2' :
      shades[Math.min(5, Math.floor(value(x) / top * 6))];
  const cities = cityView ? Array.from(group(plotting, 'city_key'), ([key, region]) => {
    const lat = mean(region.map(r => Number(r.latitude)))!, lon = mean(region.map(r => Number(r.longitude)))!;
    const listing = region.reduce((a, b) => Math.hypot(Number(b.latitude) - lat, Number(b.longitude) - lon) <
      Math.hypot(Number(a.latitude) - lat, Number(a.longitude) - lon) ? b : a);
    return { name: key, value: [listing.longitude, listing.latitude, region.length,
      mean(region.map(r => Number(r.price))), mean(region.map(r => Number(r.price_per_sqft)))] };
  }) : [];
  const shownStates = geoArea === 'mainland' ? mainlandNames : [states[geoArea]];
  const focus = filters.state && isRegion(filters.state) && plotting.length ? [
    mean(plotting.map(d => Number(d.longitude))), mean(plotting.map(d => Number(d.latitude))),
  ] : undefined;
  const cityOnMap = cities.length > 0;
  const mapData = mode === 'points' && !cityOnMap ? plotting.map(r => ({ name: String(r._row), value: [r.longitude, r.latitude] })) : [];
  const ordered = (ranking === 'city' ? byCity : byState)
    .filter(g => ranking === 'n' || g.n >= (ranking === 'city' ? 20 : 30))
    .map(g => ({ ...g, value: ranking === 'avg' ? g.avg : ranking === 'median' ? g.median : ranking === 'sqft' ? g.sqft : g.n }))
    .sort((a, b) => b.value - a.value).slice(0, 10);
  const scoreRows = bed ? rows.filter(r => String(r.bedrooms) === bed) : rows;
  const scores = locations(scoreRows, scoreLevel === 'state' ? 'state' : 'city_key')
    .filter(g => g.n >= (scoreLevel === 'state' ? 30 : 20)).sort((a, b) => b.score - a.score);
  const minN = scoreLevel === 'state' ? 30 : 20;
  const scoreTable = (items: typeof scores) => items.length ? <Table headers={['Địa bàn', 'Số tin', 'T trung vị', 'Hạng diện tích', 'Hạng tiện nghi', 'Hạng giá/ft²']}
    rows={items.map(g => [
      <button className="text-button" onClick={() => scoreLevel === 'state' ? selectState(g.key) : selectCity(g.key)}>{scoreLevel === 'state' ? states[g.key] : cityLabel(g.key)}</button>,
      fmt(g.n), <b className={g.score >= 0 ? 'positive' : 'negative'}>{g.score > 0 ? '+' : ''}{fmt(g.score, 3)}</b>,
      ...['rank_sqft', 'rank_amenity', 'rank_price_per_sqft'].map(k => fmt(mean(g.data.map(r => Number(r[k]))), 3)),
    ])} /> : <Empty title="Không có địa bàn đủ mẫu" message={'Mỗi địa bàn cần ít nhất ' + minN + ' tin phù hợp.'} />;
  return <div className="grid">
    <Panel title="Thị trường cho thuê Hoa Kỳ" sub="Chọn bang hoặc thành phố để lọc. Cuộn để phóng to, kéo để di chuyển."
      span={12} action={<Select caption="Khu vực" options={ [['mainland', '48 bang liền kề và DC'], ['AK', 'Alaska'], ['HI', 'Hawaii']] }
        value={geoArea} change={v => { if (filters.state && filters.state !== v) selectState(''); setArea(v); }} />}>
      <div className="map-controls"><Segments options={mapMetrics} value={mode} change={setMode} name="Chỉ số bản đồ" /></div>
      {rows.length ? <div className="map-field"><Chart title="Bản đồ tin cho thuê và ranh giới các bang Hoa Kỳ" height={470} fitMap
        onSelect={event => {
          if (event.componentType === 'geo' && stateByName[event.name]) selectState(stateByName[event.name]);
          if (event.componentType === 'series') {
            if (cityOnMap) selectCity(event.name);
            else if (mode === 'points') selectListing(Number(event.name));
          }
        }}
        options={{
          geo: { map: geoArea, roam: true, zoom: focus ? filters.city ? 4 : 2.35 : 1,
            ...(focus ? { center: focus } : {}), scaleLimit: { min: .8, max: 20 },
            layoutCenter: ['50%', '49%'], layoutSize: '94%', aspectScale: 1,
            itemStyle: { areaColor: '#e9ebf2', borderColor: '#fff', borderWidth: 1.2 },
            emphasis: { itemStyle: { areaColor: '#b3bcf4', borderColor: '#3b4cca' }, label: { show: false } },
            regions: shownStates.map(name => ({ name, itemStyle: { areaColor: light(stateLookup.get(stateByName[name])),
              borderColor: filters.state === stateByName[name] ? '#3b4cca' : '#fff' } })),
            tooltip: { show: true, formatter: (e: { name: string }) => {
              const r = stateLookup.get(stateByName[e.name]);
              return [e.name, fmt(r?.n ?? 0) + ' tin đăng', ...(r?.n ? ['Giá thuê TB ' + money(r.avg), 'Giá TB / ft² ' + money(r.sqft, 2)] : []),
                ...(r && r.n < 30 ? ['Dưới 30 tin phù hợp'] : [])].join('\n');
            } },
          },
          series: [{ type: 'scatter', coordinateSystem: 'geo', data: cityOnMap ? cities : mapData, symbolSize: cityOnMap ?
            (v: number[]) => Math.min(20, 6 + Math.sqrt(v[2])) : 4, itemStyle: {
              color: (p: { value: number[] }) => {
                if (!cityOnMap || mode === 'points') return '#2f3fb0';
                const n = p.value[2];
                if (mode !== 'n' && n < 20) return '#9aa0b8';
                const v = mode === 'avg' ? p.value[3] : mode === 'sqft' ? p.value[4] : n;
                return shades[Math.min(5, Math.floor(v / top * 6))];
              }, opacity: cityOnMap ? .85 : .42 },
            tooltip: { formatter: (e: { name: string; value: number[] }) => {
              if (cityOnMap) return [cityLabel(e.name), fmt(e.value[2]) + ' tin đăng',
                'Giá thuê TB ' + money(e.value[3]), 'Giá TB / ft² ' + money(e.value[4], 2),
                ...(e.value[2] < 20 ? ['Dưới 20 tin phù hợp'] : [])].join('\n');
              const r = plotting.find(d => String(d._row) === e.name);
              return r ? cityLabel(r.city_key) + '\n' + money(Number(r.price)) + ' · ' + fmt(Number(r.square_feet)) + ' ft²' : e.name;
            } },
          }],
        }} /></div> : <Empty />}
      <div className="map-foot">
        {mode === 'points' ? <span><i className="legend-dot" />{cityOnMap ? fmt(cities.length) + ' thành phố · ' : ''}{fmt(plotting.length)} tin có tọa độ trong khu vực</span> :
          <span className="map-scale">0 {shades.map(c => <i key={c} style={{ background: c }} />)} {mapFormat(top)} <em>Xám · thiếu dữ liệu hoặc mẫu nhỏ</em></span>}
        {filters.state && <button className="text-button" onClick={openExplorer}>Xem các tin đang lọc <ArrowDownRight size={14} /></button>}
      </div>
    </Panel>
    <Panel title="Xếp hạng địa bàn" sub="Theo các tin đang lọc." span={4}>
      <div className="panel-control"><Select caption="Xếp theo" value={ranking} options={measures} change={setRanking} /></div>
      <Bars items={ordered.map(g => ({ key: g.key, name: ranking === 'city' ? cityOnly(g.key) + ', ' + g.key.split('|')[1] : states[g.key],
        value: g.value, note: fmt(g.n) + ' tin đăng' }))} click={ranking === 'city' ? selectCity : selectState}
        format={v => ranking === 'sqft' ? money(v, 2) : ranking === 'n' || ranking === 'city' ? fmt(v) : money(v)} />
      <p className="footnote">Xếp hạng giá yêu cầu ≥30 tin mỗi bang. Xếp hạng thành phố yêu cầu ≥20 tin. Tổng số tin theo bang dùng mọi bang quan sát được.</p>
      {filters.state && <div className="city-list">
        <h3><MapPin size={14} /> Thành phố thuộc {states[filters.state]}</h3>
        {byCity.slice().sort((a, b) => b.n - a.n).slice(0, 6).map(g =>
          <button key={g.key} onClick={() => selectCity(g.key)}><span>{cityOnly(g.key)}</span><b>{fmt(g.n)}</b></button>)}
      </div>}
    </Panel>
    <Panel title="Giá trị thuê tương đối" sub="Hạng phần trăm được tính trong từng nhóm số phòng ngủ." span={8}
      action={<Select value={bed} change={setBed} caption="Phòng ngủ dùng cho điểm T" options={ [['', 'Mọi số phòng ngủ'], ['0','Studio'], ['1','1'], ['2','2'], ['3','3'], ['4','4']] } />}>
      <Histogram title="Phân phối điểm giá trị thuê tương đối" values={scoreRows.map(r => Number(r.value_score))} height={230} />
    </Panel>
    <Panel title="Cách đọc điểm T" span={12} className="explain-wide">
      <div className="formula">T = (rank<sub>diện tích</sub> + rank<sub>tiện nghi</sub>) / 2 − rank<sub>giá / ft²</sub></div>
      <p className="panel-copy">Diện tích lớn hơn và nhiều tiện nghi hơn làm điểm T tăng. Giá trên mỗi ft² cao hơn làm điểm giảm. Hạng phần trăm tham chiếu toàn bộ mẫu có cùng số phòng ngủ.</p>
      <Note>Trong toàn bộ mẫu đủ ngưỡng, South Dakota, Arkansas và North Carolina dẫn đầu theo T trung vị. California và Washington, DC đứng cuối. Điểm T phụ thuộc trọng số nghiên cứu và cơ cấu tin quan sát được.</Note>
    </Panel>
    <Panel title="Xếp hạng điểm giá trị" sub={'Xếp theo T trung vị với ngưỡng ≥' + minN + ' tin. Các hạng thành phần là trung bình.'} span={12}
      action={<Segments options={ [['state', 'Bang'], ['city', 'Thành phố']] } value={scoreLevel} change={setLevel} name="Cấp địa lý của điểm T" />}>
      <div className="split-tables"><div><h3>Điểm T cao nhất</h3>{scoreTable(scores.slice(0, 10))}</div>
        <div><h3>Điểm T thấp nhất</h3>{scoreTable(scores.slice(-10).reverse())}</div></div>
    </Panel>
  </div>;
}

