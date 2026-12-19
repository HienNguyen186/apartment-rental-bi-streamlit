import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Activity, ArrowUpRight, Building2, CalendarDays, ChartNoAxesCombined, ChevronRight, Database, Download, LayoutDashboard,
  Map, PawPrint, X } from 'lucide-react';
import '@fontsource-variable/inter';
import './style.css';
import { Empty, FilterBar } from './components';
import { amenitiesText, cityLabel, downloadCsv, emptyFilters, filterRows, fmt, invalidFilters, money, normalize, petLabels, readData,
  states, type Experiments, type Filters, type Row, type Snapshot } from './data';
import { Overview, Statistics } from './descriptive';
import { Market } from './market';
import { Amenities, MachineLearning } from './models';
import { Explorer } from './explorer';

const repo = 'https://github.com/nhanhoang17/Apartment-project/tree/f75d37f5b130954d3518ea2b262735d18dfad1c1';
const pages = [
  { id: 'overview', nav: 'Tổng quan', title: 'Tổng quan thị trường', desc: 'Thị trường cho thuê căn hộ Hoa Kỳ qua mẫu tin đăng năm 2019.', icon: LayoutDashboard },
  { id: 'market', nav: 'Thị trường & vị trí', title: 'Thị trường & vị trí', desc: 'Xem nơi tập trung tin đăng, mức giá chào thuê và giá trị tương đối theo địa bàn.', icon: Map },
  { id: 'amenities', nav: 'Tiện nghi & thú cưng', title: 'Tiện nghi & chính sách thú cưng', desc: 'So sánh tiện nghi được ghi trong tin và mối liên hệ với giá thuê.', icon: PawPrint },
  { id: 'statistics', nav: 'Phân tích thống kê', title: 'Phân tích thống kê', desc: 'Khảo sát phân phối, tương quan giữa các biến và độ phù hợp của mô hình.', icon: Activity },
  { id: 'ml', nav: 'Học máy', title: 'Học máy', desc: 'So sánh dự báo giá thuê trên tập kiểm tra của báo cáo và các fold kiểm định ngoài của repository.', icon: ChartNoAxesCombined },
  { id: 'explorer', nav: 'Khám phá dữ liệu', title: 'Khám phá dữ liệu', desc: 'Xem từng tin đăng, kiểm tra chất lượng và tra cứu từ điển dữ liệu.', icon: Database },
];

function getPage() {
  const route = location.hash.replace(/^#\/?/, '');
  return pages.find(p => p.id === route) ?? pages[0];
}

function Detail({ row, fields, close, explore }: { row: Row; fields: string[]; close: () => void; explore: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { dialog.current?.showModal(); }, []);
  return <dialog ref={dialog} className="listing-dialog" onCancel={close} aria-labelledby="detail-title"
    onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="dialog-head"><div><p>Tin số {fmt(Number(row.id ?? row._row))}</p><h2 id="detail-title">{cityLabel(row.city_key)}</h2></div>
      <button className="icon-button" aria-label="Đóng chi tiết tin" onClick={close}><X size={20} /></button></div>
    <div className="listing-price">{money(Number(row.price))} <span>mỗi tháng</span></div>
    <dl className="listing-fields">
      <div><dt>Diện tích</dt><dd>{row.square_feet == null ? '—' : fmt(Number(row.square_feet)) + ' ft²'}</dd></div>
      <div><dt>Phòng ngủ</dt><dd>{row.bedrooms === 0 ? 'Studio' : row.bedrooms ?? '—'}</dd></div>
      <div><dt>Phòng tắm</dt><dd>{row.bathrooms ?? '—'}</dd></div>
      <div><dt>Bang</dt><dd>{states[String(row.state)] ?? '—'}</dd></div>
      <div><dt>Tọa độ</dt><dd>{row.latitude == null || row.longitude == null ? '—' : fmt(Number(row.latitude), 4) + ', ' + fmt(Number(row.longitude), 4)}</dd></div>
      <div><dt>Chính sách thú cưng</dt><dd>{petLabels[String(row._pet)]}</dd></div>
      {typeof row.value_score === 'number' && <div><dt>Điểm T</dt><dd>{fmt(row.value_score, 3)}</dd></div>}
      <div><dt>Nguồn tin</dt><dd>{row.source ?? '—'}</dd></div>
    </dl>
    <h3>Tiện nghi được liệt kê</h3><p>{amenitiesText(row, fields) || 'Tin không ghi danh sách tiện nghi.'}</p>
    {row.title && <><h3>{row.title}</h3><p>{row.body}</p></>}
    {row.city_key && <button className="button primary" onClick={explore}>Xem tin trong thành phố này <ArrowUpRight size={15} /></button>}
  </dialog>;
}

function App() {
  const [page, setPage] = useState(getPage);
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [clean, setClean] = useState<Snapshot>();
  const [rawData, setRawData] = useState<Snapshot>();
  const [experiments, setExperiments] = useState<Experiments>();
  const [raw, setRaw] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [detail, setDetail] = useState<Row>();

  useEffect(() => {
    const navigate = () => { setPage(getPage()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', navigate);
    return () => window.removeEventListener('hashchange', navigate);
  }, []);
  useEffect(() => { document.title = page.nav + ' | Apartment Rental Analytics'; }, [page]);
  useEffect(() => {
    let active = true;
    Promise.all([readData<Snapshot>('listings'), readData<Experiments>('experiments')])
      .then(([s, e]) => { if (active) { setClean(s); setExperiments(e); } })
      .catch(e => { if (active) setError(String(e.message ?? e)); });
    return () => { active = false; };
  }, [retry]);
  useEffect(() => {
    if (!raw || page.id !== 'explorer' || rawData) return;
    let active = true;
    readData<Snapshot>('raw').then(s => { if (active) setRawData(s); })
      .catch(e => { if (active) setError(String(e.message ?? e)); });
    return () => { active = false; };
  }, [page.id, raw, rawData, retry]);

  const isRaw = raw && page.id === 'explorer';
  const current = isRaw ? rawData : clean;
  const dataset = useMemo(() => current ? normalize(current) : [], [current]);
  const fields = useMemo(() => clean?.columns.filter(k => k.startsWith('am_')) ?? [], [clean]);
  const rows = useMemo(() => invalidFilters(filters) ? [] : filterRows(dataset, filters), [dataset, filters]);
  const selectState = (s: string) => setFilters(prior => ({ ...prior, state: prior.state === s ? '' : s, city: '' }));
  const selectCity = (c: string) => setFilters(prior => ({ ...prior, state: c.split('|').at(-1) ?? '', city: c }));
  const selectListing = (i: number) => { if (dataset[i - 1]) setDetail(dataset[i - 1]); };
  const goExplorer = () => { setRaw(false); location.hash = '/explorer'; };
  const rendered = current && experiments && !error;
  const hasRail = rendered && page.id !== 'ml';
  return <div className="app-shell">
    <a href="#main" className="skip-link" onClick={e => { e.preventDefault(); document.getElementById('main')?.focus(); }}>Đến nội dung chính</a>
    <header className="masthead">
      <div className="mast-row">
        <a href="#/overview" className="brand"><span className="brand-mark"><Building2 size={21} strokeWidth={1.8} /></span>
          <span><strong>Apartment</strong><span>Rental Analytics</span></span></a>
        <div className="top-actions">
          <span className="period"><CalendarDays size={15} /> Tháng 9–12/2019</span>
          {page.id !== 'ml' && <button className="button accent" disabled={!rows.length || !current} onClick={() => current && downloadCsv(rows, current.columns, 'rental-selection.csv')}>
            <Download size={15} /> <span>Xuất CSV</span></button>}
        </div>
      </div>
      <nav className="tabs" aria-label="Trang phân tích"><span className="nav-label">PHÂN TÍCH CHO THUÊ</span>
        {pages.map((p, i) => <a key={p.id} href={'#/' + p.id} aria-current={page.id === p.id ? 'page' : undefined}
          className={page.id === p.id ? 'tab active' : 'tab'}><span className="tab-index">{String(i + 1).padStart(2, '0')}</span>
          <p.icon size={16} strokeWidth={1.8} /><span>{p.nav}</span></a>)}
      </nav>
    </header>
    <section className="hero">
      <div className="hero-inner">
        <div>
          <div className="breadcrumbs"><span>Rental Analytics</span><ChevronRight size={13} /><b>{page.nav}</b>
            <span className="eyebrow">{page.id === 'ml' ? 'ĐÁNH GIÁ MÔ HÌNH' : 'THỊ TRƯỜNG CHO THUÊ HOA KỲ'}</span></div>
          <h1>{page.title}</h1><p>{page.desc}</p>
        </div>
        <div className="snapshot"><span className="snapshot-dot" /><div>{isRaw ? 'Dữ liệu gốc UCI' : 'Mẫu nghiên cứu'}<small>17/09 – 26/12/2019</small></div></div>
      </div>
    </section>
    <div className={'layout' + (hasRail ? ' with-rail' : '')}>
      {hasRail && <aside className="rail"><FilterBar all={dataset} fields={fields} filters={filters} set={setFilters} resultCount={rows.length} raw={isRaw} /></aside>}
      <main id="main" tabIndex={-1} className="content">
        {!rendered && (error ? <div className="error-state" role="alert"><Empty title="Không tải được dữ liệu" message={error} />
          <button className="button primary" onClick={() => { setError(''); setRetry(v => v + 1); }}>Thử tải lại</button></div> :
          <div className="loading" role="status"><span>Đang tải dữ liệu…</span><i /><i /><i /></div>)}
        {rendered && <>
          {page.id === 'overview' && <Overview rows={rows} amenities={fields} selectState={selectState} selectListing={selectListing} />}
          {page.id === 'market' && <Market rows={rows} filters={filters} selectState={selectState}
            selectCity={selectCity} selectListing={selectListing} openExplorer={goExplorer} />}
          {page.id === 'amenities' && <Amenities rows={rows} fields={fields} experiments={experiments} filters={filters} change={setFilters} />}
          {page.id === 'statistics' && <Statistics rows={rows} />}
          {page.id === 'ml' && <MachineLearning experiments={experiments} />}
          {page.id === 'explorer' && <Explorer snapshot={current} rows={rows} raw={isRaw}
            selectDataset={setRaw} selectListing={setDetail} />}
        </>}
      </main>
    </div>
    <footer className="footer"><div className="footer-inner">
      <div className="footer-source"><Database size={17} /><div><strong>Mẫu UCI 2019</strong><small>Tin cho thuê tại Hoa Kỳ</small></div></div>
      <span>Apartment Rental Analytics</span><span>UCI Apartment for Rent Classified · Nghiên cứu DS111</span>
      <a target="_blank" rel="noreferrer" href={repo}>Xem nguồn dữ liệu <ArrowUpRight size={13} /></a>
      <a target="_blank" rel="noreferrer" href={repo}>Dữ liệu và notebook <ArrowUpRight size={13} /></a>
    </div></footer>
    {detail && <Detail row={detail} fields={fields} close={() => setDetail(undefined)} explore={() => {
      selectCity(String(detail.city_key)); setDetail(undefined); goExplorer();
    }} />}
  </div>;
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><App /></React.StrictMode>);

