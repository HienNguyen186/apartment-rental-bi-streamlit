import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, CircleHelp, Filter, RotateCcw, Search, X } from 'lucide-react';
import * as echarts from 'echarts/core';
import { BarChart, BoxplotChart, CustomChart, HeatmapChart, LineChart, ScatterChart } from 'echarts/charts';
import { AriaComponent, DataZoomComponent, GeoComponent, GridComponent, MarkLineComponent, TooltipComponent, VisualMapComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsCoreOption, EChartsType } from 'echarts/core';
import { cityLabel, emptyFilters, fmt, group, histogram, invalidFilters, label, mean, median, money, petLabels, states, type Filters, type Row } from './data';

echarts.use([BarChart, BoxplotChart, CustomChart, HeatmapChart, LineChart, ScatterChart, AriaComponent, DataZoomComponent,
  GeoComponent, GridComponent, MarkLineComponent, TooltipComponent, VisualMapComponent, CanvasRenderer]);
export const registerMap = echarts.registerMap;
export const green = '#3b4cca';
export const palette = ['#3b4cca', '#5a6be0', '#93a0ee', '#c2c9f7', '#dfe3fb'];
export const gridLine = '#e8eaf3';
const muted = '#5c6280';
export type ChartEvent = { name: string; dataIndex: number; componentType: string; value: unknown };
export type ChartOption = EChartsCoreOption;

export function Chart({ options, title, height = 275, onSelect, fitMap = false }:
  { options: ChartOption; title: string; height?: number; onSelect?: (ev: ChartEvent) => void; fitMap?: boolean }) {
  const node = useRef<HTMLDivElement>(null);
  const chart = useRef<EChartsType | null>(null);
  const handler = useRef(onSelect);
  handler.current = onSelect;
  useEffect(() => {
    const el = node.current!;
    chart.current = echarts.init(el, undefined, { renderer: 'canvas' });
    const c = chart.current;
    const observer = new ResizeObserver(() => {
      c.resize();
      if (fitMap) c.setOption({ geo: { layoutSize: Math.min(c.getWidth() * .91, c.getHeight() * 1.83) } });
    });
    observer.observe(el);
    c.on('click', event => handler.current?.(event as ChartEvent));
    return () => { observer.disconnect(); c.dispose(); };
  }, [fitMap]);
  useEffect(() => {
    const c = chart.current;
    c?.setOption({
      animation: false, textStyle: { fontFamily: 'Inter Variable, Inter, system-ui, sans-serif', color: muted, fontSize: 11 },
      aria: { enabled: true, label: { description: title } },
      tooltip: { renderMode: 'richText', confine: true, backgroundColor: '#1a1f3d', borderWidth: 0,
        padding: [9, 12], textStyle: { color: '#fff', fontSize: 12 } },
      ...options,
      ...(fitMap ? { geo: { ...(options.geo as Record<string, unknown>), layoutSize: Math.min(c.getWidth() * .91, c.getHeight() * 1.83) } } : {}),
    }, { notMerge: true });
  }, [options, title, fitMap]);
  return <div className="chart" role="img" aria-label={title} style={{ height }} ref={node} />;
}

export function Panel({ title, sub, action, children, span = 6, className = '' }:
  { title: string; sub?: string; action?: ReactNode; children: ReactNode; span?: number; className?: string }) {
  return <section className={'panel ' + className} style={{ '--span': span } as React.CSSProperties}>
    <div className="panel-heading"><div><h2>{title}</h2>{sub && <p>{sub}</p>}</div>{action}</div>
    {children}
  </section>;
}

export function Empty({ title = 'Không có tin phù hợp', message = 'Điều chỉnh bộ lọc để mở rộng phạm vi.' }:
  { title?: string; message?: string }) {
  return <div className="empty" role="status"><Search size={22} /><strong>{title}</strong><p>{message}</p></div>;
}

export function Interpretation({ observe, meaning, limit }: { observe: string; meaning: string; limit: string }) {
  return <div className="interpretation">
    <p><b>Quan sát</b> {observe}</p><p><b>Diễn giải</b> {meaning}</p><p><b>Giới hạn</b> {limit}</p>
  </div>;
}

export function Note({ children }: { children: ReactNode }) {
  return <div className="note"><CircleHelp size={16} /><div>{children}</div></div>;
}

export function Select({ caption, value, options, change }: {
  caption: string; value: string; options: [string, string][]; change: (s: string) => void;
}) {
  return <label className="select"><span>{caption}</span><div className="select-control"><select aria-label={caption} value={value} onChange={e => change(e.target.value)}>
    {options.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
  </select><ChevronDown size={13} aria-hidden="true" /></div></label>;
}

export function Segments({ options, value, change, name }: {
  options: [string, string][]; value: string; change: (s: string) => void; name: string;
}) {
  return <div className="segments" role="group" aria-label={name}>
    {options.map(([key, title]) => <button key={key} type="button" aria-pressed={value === key}
      className={value === key ? 'selected' : ''} onClick={() => change(key)}>{title}</button>)}
  </div>;
}

export function FilterBar({ all, fields, filters, set, resultCount, raw }:
  { all: Row[]; fields: string[]; filters: Filters; set: (f: Filters) => void; resultCount: number; raw: boolean }) {
  const [details, showDetails] = useState(false);
  const [cityDraft, setCityDraft] = useState('');
  const cities = [...group(all.filter(r => !filters.state || r.state === filters.state), 'city_key').keys()].sort();
  const match = cityDraft.trim().toLowerCase();
  const cityOptions = cities.filter(c => (cityLabel(c) + ' ' + (states[c.split('|').at(-1) ?? ''] ?? '')).toLowerCase().includes(match));
  const stateOptions = [...group(all, 'state').keys()].sort((a, b) => states[a]?.localeCompare(states[b] ?? b));
  const levels = (key: string): [string, string][] => [['', 'Tất cả'], ...Array.from(group(all, key).keys()).sort((a, b) => +a - +b).map(v =>
    [v, key === 'bedrooms' && v === '0' ? 'Studio' : v] as [string, string])];
  const active = Object.entries(filters).filter(([, value]) => value !== '');
  const change = (key: keyof Filters, value: string) => set(key === 'state'
    ? { ...filters, state: value, city: '' } : { ...filters, [key]: value });
  return <section className="filters" aria-label="Bộ lọc tin đăng">
    <div className="filter-row">
      <div className="filter-title"><Filter size={16} /> <b>Bộ lọc</b></div>
      <Select caption="Bang" value={filters.state} options={ [['', 'Tất cả'], ...stateOptions.map(s => [s, states[s] ?? s] as [string, string])] }
        change={v => { setCityDraft(''); change('state', v); }} />
      <Select caption="Thành phố" value={filters.city} options={ [['', 'Tất cả'], ...[...new Set([...cityOptions, ...(filters.city ? [filters.city] : [])])]
        .map(c => [c, cityLabel(c)] as [string, string])] } change={v => { setCityDraft(''); change('city', v); }} />
      <Select caption="Phòng ngủ" value={filters.bedrooms} options={levels('bedrooms')} change={v => change('bedrooms', v)} />
      <button className="button small" aria-expanded={details} onClick={() => showDetails(v => !v)}>Bộ lọc khác <ChevronDown size={13} /></button>
      <button className="text-button reset" onClick={() => { set(emptyFilters); setCityDraft(''); }} disabled={!active.length && !cityDraft}>
        <RotateCcw size={14} /> Đặt lại</button>
      <span className="filter-count" aria-live="polite">{fmt(resultCount)} tin đăng</span>
    </div>
    {details && <div className="filter-expanded">
      <label className="select"><span>Tìm thành phố</span><input aria-label="Tìm thành phố" placeholder="Tên thành phố hoặc bang" value={cityDraft} onChange={e => setCityDraft(e.target.value)} /></label>
      <Select caption="Phòng tắm" value={filters.bathrooms} options={levels('bathrooms')} change={v => change('bathrooms', v)} />
      <Select caption="Thú cưng" value={filters.pet} options={ [['', 'Mọi chính sách'], ['both', 'Cả chó và mèo'], ['cats', 'Chỉ mèo'],
        ['dogs', 'Chỉ chó'], ['none', 'Cấm nuôi hoặc không ghi']] } change={v => change('pet', v)} />
      <Select caption="Tiện nghi" value={filters.amenity} options={ [['', 'Mọi tiện nghi'], ...fields.map(k => [k, label(k)] as [string, string])] }
        change={v => change('amenity', v)} />
      {([['minPrice', 'Giá từ (USD)'], ['maxPrice', 'Giá đến (USD)'], ['minSqft', 'Diện tích từ (ft²)'], ['maxSqft', 'Diện tích đến (ft²)']] as const).map(([key, text]) =>
        <label className="select" key={key}><span>{text}</span><input aria-label={text} type="number" min={0} value={filters[key]}
          placeholder="Bất kỳ" aria-invalid={invalidFilters(filters)} onChange={e => change(key, e.target.value)} /></label>)}
    </div>}
    {active.length > 0 && <div className="filter-chips">
      {active.map(([key, value]) => <button key={key} onClick={() => change(key as keyof Filters, '')}
        aria-label={'Bỏ bộ lọc ' + label(key)}>{label(key)} <b>{key === 'state' ? states[value] : key === 'city' ? cityLabel(value) :
          key === 'amenity' ? label(value) : key === 'pet' ? petLabels[value] : value}</b><X size={12} /></button>)}
      {raw && <span>Trường dữ liệu gốc</span>}
    </div>}
    {invalidFilters(filters) && <div className="filter-error" role="alert">Nhập giá trị không âm và bảo đảm cận dưới không vượt cận trên.</div>}
  </section>;
}

export function Bars({ items, format = fmt, click, max, className = '' }: {
  items: { key: string; name: string; value: number; note?: string }[]; format?: (v: number) => string;
  click?: (key: string) => void; max?: number; className?: string;
}) {
  if (!items.length) return <Empty />;
  const top = max ?? Math.max(...items.map(i => i.value), 1);
  return <div className={'bars ' + className}>{items.map((item, i) => {
    const inner = <><span className="bar-name">{item.name}</span>
      <span className="bar-track"><span className="bar-fill" style={{ width: (Math.max(0, item.value) / top * 100) + '%',
        backgroundColor: i === 0 ? green : '#93a0ee' }} /></span>
      <b>{format(item.value)}</b></>;
    return click ? <button key={item.key} className="bar-row" onClick={() => click(item.key)}
      title={item.name + ' · ' + format(item.value) + (item.note ? ' · ' + item.note : '')}>{inner}</button> :
      <div key={item.key} className="bar-row" title={item.name + ' · ' + format(item.value) + (item.note ? ' · ' + item.note : '')}>{inner}</div>;
  })}</div>;
}

export function Table({ headers, rows, className = '' }: { headers: ReactNode[]; rows: ReactNode[][]; className?: string }) {
  return <div className={'table-scroll ' + className} tabIndex={0} role="region" aria-label="Bảng kết quả có thể cuộn"><table>
    <thead><tr>{headers.map((h, i) => <th scope="col" key={i}>{h}</th>)}</tr></thead>
    <tbody>{rows.map((cells, i) => <tr key={i}>{cells.map((v, j) => <td key={j}>{v}</td>)}</tr>)}</tbody>
  </table></div>;
}

export function SortLabel({ field, ordering, onClick }: {
  field: string; ordering: { field: string; desc: boolean }; onClick: () => void;
}) {
  return <button className="sort-label" onClick={onClick} aria-label={'Sắp xếp theo ' + label(field) +
    (ordering.field === field ? (ordering.desc ? ', hiện giảm dần' : ', hiện tăng dần') : '')}>
    {label(field)} {ordering.field === field && (ordering.desc ? <ArrowDown size={13} /> : <ArrowUp size={13} />)}
  </button>;
}

export const valueAxis = (name = '', format?: (n: number) => string) => ({
  type: 'value', name, nameLocation: 'middle', nameGap: 27,
  axisLabel: { color: muted, formatter: format ?? ((v: number) => fmt(v)) },
  splitLine: { lineStyle: { color: gridLine } },
});

export function Histogram({ title, values, dollars = false, mark = false, log = false, height = 248, axisName, zero = false }:
  { title: string; values: number[]; dollars?: boolean; mark?: boolean; log?: boolean; height?: number; axisName?: string; zero?: boolean }) {
  if (!values.length) return <Empty />;
  const bins = histogram(log ? values.filter(v => v > 0).map(v => Math.log10(v)) : values);
  const f = (n: number) => dollars ? money(log ? 10 ** n : n) : fmt(n, Math.abs(n) < 1 ? 2 : 0);
  const axis = (n: number | null) => log && n !== null ? Math.log10(n) : n;
  const range = [bins[0][0], bins.at(-1)![1]];
  const options: ChartOption = {
    grid: { top: mark ? 32 : 14, left: 52, right: 16, bottom: 42 },
    xAxis: { ...valueAxis(axisName ?? (dollars ? (log ? 'Giá thuê (USD, thang log)' : 'Giá thuê (USD)') : ''), f),
      min: range[0], max: range[1], splitNumber: 5, splitLine: { show: false }, axisLine: { onZero: false } },
    yAxis: { ...valueAxis(), name: 'Số tin', nameLocation: 'end', nameGap: 10, minInterval: 1, axisLine: { onZero: false } },
    series: [{
      type: 'custom', data: bins, encode: { x: [0, 1], y: 2 },
      tooltip: { formatter: (p: { value: number[] }) => f(p.value[0]) + ' – ' + f(p.value[1]) + '\n' + fmt(p.value[2]) + ' tin đăng' },
      renderItem: (_: unknown, api: {value(i: number): number; coord(v: number[]): number[]}) => {
        const a = api.coord([api.value(0), api.value(2)]), b = api.coord([api.value(1), 0]);
        return { type: 'rect', shape: { x: a[0] + 1, y: a[1], width: Math.max(1, b[0] - a[0] - 2), height: Math.max(0, b[1] - a[1]) },
          style: { fill: '#4255d4' }, emphasis: { style: { fill: '#6b7cf0' } } };
      },
    }, ...(zero && range[0] <= 0 && range[1] >= 0 ? [{
      type: 'line', data: [], markLine: { symbol: 'none', silent: true,
        label: { show: false }, lineStyle: { color: '#d0603a', width: 1.5 }, data: [{ xAxis: 0 }] },
    }] : []), ...(mark ? [{
      type: 'line', data: [], markLine: { symbol: ['none', 'none'], silent: true, label: { position: 'insideEndTop',
        formatter: '{b}', fontSize: 10 }, data: [
        { name: 'Trung vị', xAxis: axis(median(values)), lineStyle: { color: '#1a1f3d', width: 2 }, label: { offset: [-5, -5] } },
        { name: 'Trung bình', xAxis: axis(mean(values)), lineStyle: { color: '#e0663d', width: 2 }, label: { position: 'insideEndBottom' } },
      ] },
    }] : [])],
  };
  return <Chart title={title} options={options} height={height} />;
}

export function Scatter({ rows, x, y = 'price', title, height = 284, select }:
  { rows: Row[]; x: string; y?: string; title: string; height?: number; select?: (id: number) => void }) {
  const data = rows.filter(r => typeof r[x] === 'number' && typeof r[y] === 'number');
  if (!data.length) return <Empty />;
  return <Chart title={title} height={height} onSelect={ev => {
    if (ev.componentType === 'series' && data[ev.dataIndex]) select?.(Number(data[ev.dataIndex]._row));
  }} options={{
    grid: { top: 18, right: 22, left: 66, bottom: 49 },
    xAxis: valueAxis(x === 'square_feet' ? 'Diện tích (ft²)' : label(x)),
    yAxis: valueAxis(y === 'price' ? 'Giá thuê (USD)' : label(y), y === 'price' ? v => money(v) : undefined),
    series: [{ type: 'scatter', progressive: 0, data: data.map(r => [r[x], r[y]]), symbolSize: 5, itemStyle: { color: green, opacity: .32 },
      tooltip: { formatter: (e: { dataIndex: number }) => {
        const r = data[e.dataIndex];
        return cityLabel(r.city_key) + '\n' + label(x) + ' ' + fmt(Number(r[x]), x === 'bathrooms' ? 1 : 0) + '\n' + money(Number(r[y]));
      } },
    }],
  }} />;
}

