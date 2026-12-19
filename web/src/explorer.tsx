import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Columns3, Download, Search } from 'lucide-react';
import { Empty, Note, Panel, Segments, SortLabel, Table } from './components';
import { cityLabel, downloadCsv, fmt, label, mean, median, money, quantile, sorted, type Row, type Snapshot } from './data';

const descriptions: Record<string, [string, string, string]> = {
  id: ['Mã định danh của tin gốc', 'ID', 'Tra cứu bản ghi'],
  price: ['Giá chào thuê mỗi tháng', 'USD', 'KPI, xếp hạng và biến mục tiêu'],
  square_feet: ['Diện tích căn hộ trong tin đăng', 'ft²', 'KPI, diện tích và biến kiểm soát'],
  bedrooms: ['Số phòng ngủ, 0 biểu thị căn studio', 'phòng', 'Lọc, chia nhóm xếp hạng và mô hình hóa'],
  bathrooms: ['Số phòng tắm, kể cả phòng tắm bán phần', 'phòng', 'Lọc và mô hình hóa'],
  state: ['Mã gồm hai ký tự của bang Hoa Kỳ hoặc DC', 'mã', 'Nhóm vị trí và hiệu ứng cố định'],
  cityname: ['Tên thành phố ghi trong tệp UCI', 'văn bản', 'Vị trí gốc'],
  city_key: ['Cặp thành phố và bang đã chuẩn hóa', 'khóa', 'Nhóm và mã hóa vị trí'],
  price_per_sqft: ['Giá chào thuê mỗi tháng chia cho diện tích', 'USD/ft²', 'Xếp hạng địa bàn và điểm T'],
  latitude: ['Vĩ độ ghi trong dữ liệu', 'độ', 'Bản đồ và khoảng cách Haversine'],
  longitude: ['Kinh độ ghi trong dữ liệu', 'độ', 'Bản đồ và khoảng cách Haversine'],
  amenities: ['Các nhãn tiện nghi trong tin đăng', 'nhãn', 'Kiểm tra độ phủ và lọc'],
  pets_allowed: ['Chính sách thú cưng ghi trong tin', 'nhãn', 'Kiểm tra độ phủ và lọc'],
  has_amenities: ['Tin có liệt kê tiện nghi', '0/1', 'Biến kiểm soát'],
  num_amenities: ['Số tiện nghi được mã hóa', 'số lượng', 'Độ phủ và điểm T'],
  num_pets_allowed: ['Số nhóm thú cưng được liệt kê', 'số lượng', 'Tổng hợp chính sách thú cưng'],
  log_price: ['Log tự nhiên của giá chào thuê', 'log USD', 'Biến phụ thuộc hồi quy'],
  log_sqft: ['Log tự nhiên của diện tích sàn', 'log ft²', 'Biến giải thích hồi quy'],
  rank_sqft: ['Hạng phần trăm diện tích trong nhóm phòng ngủ', '0–1', 'Thành phần điểm T'],
  rank_amenity: ['Hạng phần trăm số tiện nghi trong nhóm phòng ngủ', '0–1', 'Thành phần điểm T'],
  rank_price_per_sqft: ['Hạng phần trăm giá/ft² trong nhóm phòng ngủ', '0–1', 'Thành phần điểm T'],
  value_score: ['Trung bình hạng diện tích và tiện nghi trừ hạng giá/ft²', 'chỉ số', 'Xếp hạng giá trị tương đối'],
  datetime: ['Ngày và giờ đăng', 'datetime', 'Kỳ quan sát'],
  time: ['Thời điểm đăng theo giây Unix', 's', 'Kỳ quan sát'],
  month: ['Tháng lấy từ thời điểm đăng', 'month', 'Biến kiểm soát'],
  source: ['Trang đăng tin gốc', 'văn bản', 'Biến kiểm soát và nguồn gốc dữ liệu'],
  title: ['Tiêu đề tin gốc', 'văn bản', 'Tìm trong dữ liệu gốc'],
  body: ['Mô tả trong tin gốc', 'văn bản', 'Tìm trong dữ liệu gốc'],
  address: ['Địa chỉ ghi trong tin gốc', 'văn bản', 'Tra cứu nguồn'],
  currency: ['Mã tiền tệ trong tin gốc', 'mã', 'Kiểm tra đơn vị'],
  price_display: ['Chuỗi giá hiển thị trong tin gốc', 'văn bản', 'Tra cứu nguồn'],
  price_type: ['Kỳ thanh toán trong tin gốc', 'văn bản', 'Kiểm tra đơn vị'],
  category: ['Danh mục tin theo nguồn', 'văn bản', 'Tra cứu nguồn'],
  fee: ['Cờ phí ghi trong tin gốc', 'văn bản', 'Siêu dữ liệu nguồn'],
  has_photo: ['Trạng thái ảnh trong tin gốc', 'category', 'Độ phủ và kiểm soát mô hình'],
};

function definition(key: string): [string, string, string] {
  if (key.startsWith('am_')) return [label(key) + ' được liệt kê trong tin', '0/1', 'Phân tích tiện nghi và dự báo'];
  if (key.startsWith('pets_')) return [label(key) + ' · cờ chính sách', '0/1', 'Nhóm thú cưng và dự báo'];
  if (key.startsWith('photo_')) return [label(key) + ' · cờ tình trạng ảnh', '0/1', 'Biến kiểm soát'];
  return descriptions[key] ?? [label(key) + ' · trường nguồn', '—', 'Kiểm tra nguồn'];
}

const contains = (row: Row, needle: string) => Object.values(row).some(v => String(v ?? '').toLowerCase().includes(needle));
const preferred = ['price', 'square_feet', 'bedrooms', 'bathrooms', 'cityname', 'city_key', 'state', 'latitude',
  'longitude', 'amenities', 'pets_allowed', 'num_amenities'];

function display(key: string, value: Row[string]) {
  if (value == null) return '—';
  if (key === 'city_key') return cityLabel(value);
  if (key === 'price') return money(Number(value), Number(value) % 1 ? 2 : 0);
  if (key === 'latitude' || key === 'longitude') return fmt(Number(value), 4);
  if (typeof value === 'number') return fmt(value, Number.isInteger(value) ? 0 : key.startsWith('log_') || key.includes('rank') ? 4 : 2);
  return String(value);
}

export function Explorer({ snapshot, rows, raw, selectDataset, selectListing }: {
  snapshot: Snapshot; rows: Row[]; raw: boolean; selectDataset: (raw: boolean) => void; selectListing: (row: Row) => void;
}) {
  const [view, setView] = useState('table');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);
  const [columnMenu, showColumns] = useState(false);
  const [selection, setSelection] = useState<{ raw: boolean; cols: string[] } | null>(null);
  const [ordering, order] = useState({ field: 'price', desc: false });
  const columns = selection?.raw === raw ? selection.cols : preferred.filter(k => snapshot.columns.includes(k));
  const sourceRows = snapshot.rows;
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const selected = q ? rows.filter(r => contains(r, q)) : rows;
    return [...selected].sort((a, b) => {
      const va = a[ordering.field], vb = b[ordering.field];
      if (va == null || vb == null) return va == null && vb == null ? 0 : va == null ? 1 : -1;
      const comp = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb));
      return ordering.desc ? -comp : comp;
    });
  }, [rows, search, ordering]);
  const summary = useMemo(() => {
    if (view === 'table') return [];
    return snapshot.columns.map((key, i) => {
      const values = sourceRows.map(r => r[i]).filter(v => v != null);
      const numeric = sorted(values.filter((v): v is number => typeof v === 'number'));
      const q1 = quantile(numeric, .25), q3 = quantile(numeric, .75);
      const iqr = q1 === null || q3 === null ? 0 : q3 - q1;
      const outlier = q1 !== null && q3 !== null ?
        numeric.filter(v => v < q1 - 1.5 * iqr || v > q3 + 1.5 * iqr).length : 0;
      return { key, missing: sourceRows.length - values.length, unique: new Set(values).size,
        type: snapshot.types[key], min: numeric[0] ?? null, max: numeric.at(-1) ?? null,
        avg: mean(numeric), med: median(numeric), outlier: numeric.length ? outlier : null };
    });
  }, [view, sourceRows, snapshot.columns, snapshot.types]);

  const pages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const shown = Math.min(page, pages);
  const offset = (shown - 1) * pageSize;
  const visible = filtered.slice(offset, offset + pageSize);

  return <div className="grid">
    <Panel title={raw ? 'Tin đăng gốc UCI' : 'Tin đăng đã làm sạch'} span={12}
      sub={raw ? 'Có đủ 22 cột gốc. Thống kê chất lượng dùng toàn bộ 10.000 tin.' :
        'Các trường nghiên cứu và bốn cột dẫn xuất dùng để tính điểm T.'}
      action={<Segments options={ [['clean','Đã làm sạch'],['raw','UCI gốc']] } value={raw ? 'raw' : 'clean'} change={v => { setPage(1); selectDataset(v === 'raw'); }}
        name="Bộ dữ liệu tin đăng" />}>
      <div className="explorer-controls">
        <Segments options={ [['table','Tin đăng'],['quality','Chất lượng dữ liệu'],['dictionary','Từ điển dữ liệu']] }
          value={view} change={setView} name="Chế độ khám phá" />
      </div>
      {view === 'table' && <>
        <div className="explorer-controls">
          <label className="search"><Search size={16} /><input type="search" aria-label="Tìm trong tin đăng"
            placeholder="Tìm trong tin đăng…" value={search} onChange={e => { setSearch(e.target.value); setPage(1); }} /></label>
          <button className="button" aria-expanded={columnMenu} onClick={() => showColumns(v => !v)}><Columns3 size={15} /> Chọn cột</button>
          <button className="button primary" disabled={!filtered.length} onClick={() =>
            downloadCsv(filtered, columns, raw ? 'uci-rental-listings.csv' : 'rental-listings.csv')}><Download size={15} /> Xuất kết quả</button>
        </div>
        {columnMenu && <div className="column-menu">
          {snapshot.columns.map(key => <label key={key}><input type="checkbox" checked={columns.includes(key)}
            disabled={columns.length === 1 && columns.includes(key)} onChange={e => setSelection({ raw, cols: e.target.checked ?
              [...columns, key] : columns.filter(c => c !== key) })} />{label(key)}</label>)}
        </div>}
        {visible.length ? <Table headers={[<span>Bản ghi</span>, ...columns.map(key =>
          <SortLabel field={key} ordering={ordering} onClick={() => { order({ field: key, desc: key === ordering.field ? !ordering.desc : false }); setPage(1); }} />)]}
          rows={visible.map(r => [
            <button className="text-button" onClick={() => selectListing(r)}>#{fmt(Number(r.id ?? r._row))}</button>,
            ...columns.map(key => <span className="table-cell" title={String(r[key] ?? '')}>{display(key, r[key])}</span>),
          ])} /> : <Empty />}
        <div className="pagination">
          <span>{fmt(filtered.length ? offset + 1 : 0)}–{fmt(Math.min(offset + pageSize, filtered.length))} / {fmt(filtered.length)}</span>
          <label>Số dòng <select aria-label="Số dòng mỗi trang" value={pageSize} onChange={e => { setPageSize(+e.target.value); setPage(1); }}>
            {[12, 25, 50, 100].map(size => <option key={size}>{size}</option>)}</select></label>
          <button className="icon-button" aria-label="Trang trước" disabled={shown <= 1} onClick={() => setPage(shown - 1)}><ChevronLeft size={17} /></button>
          <span>Trang {shown} / {pages}</span>
          <button className="icon-button" aria-label="Trang sau" disabled={shown >= pages} onClick={() => setPage(shown + 1)}><ChevronRight size={17} /></button>
        </div>
      </>}
      {view === 'quality' && <>
        <Note>{fmt(snapshot.rows.length)} tin trong tệp nguồn · {fmt(snapshot.duplicates)} dòng trùng trên các cột gốc · ngoại lệ của biến liên tục được tính ở ngưỡng 1,5 × IQR.</Note>
        <Table headers={['Biến', 'Kiểu dữ liệu', 'Thiếu', 'Số giá trị khác nhau', 'Nhỏ nhất', 'Lớn nhất', 'Trung bình', 'Trung vị', 'Ngoại lệ IQR']} rows={summary.map(s => [
          <code>{s.key}</code>, s.type, fmt(s.missing), fmt(s.unique), fmt(s.min, 2), fmt(s.max, 2), fmt(s.avg, 2), fmt(s.med, 2),
          ['price','square_feet','latitude','longitude','price_per_sqft','log_price','log_sqft'].includes(s.key) ? fmt(s.outlier) : '—',
        ])} />
      </>}
      {view === 'dictionary' && <Table headers={['Biến', 'Kiểu dữ liệu', 'Mô tả', 'Đơn vị', 'Tỷ lệ thiếu', 'Mục đích sử dụng']} rows={summary.map(s => {
        const [description, unit, usage] = definition(s.key);
        return [<code>{s.key}</code>, s.type, description, unit, fmt(s.missing / sourceRows.length * 100, 2) + '%', usage];
      })} />}
    </Panel>
  </div>;
}

