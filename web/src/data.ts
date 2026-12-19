export type Cell = string | number | null;
export type Row = Record<string, Cell>;
export type Snapshot = {
  columns: string[]; types: Record<string, string>; rows: Cell[][]; duplicates: number; sha256: string; commit?: string;
};
export type Filters = {
  state: string; city: string; bedrooms: string; bathrooms: string; minPrice: string; maxPrice: string;
  minSqft: string; maxSqft: string; pet: string; amenity: string;
};
export type Effect = { name: string; pet: boolean; n: number; m2: number; lo: number; hi: number;
  p2: number; m1: number; p1: number };
export type Experiment = { name: string; mse: number; sd: number; r2: number; r2sd: number;
  folds: { fold: number; n: number; k: number; mse: number; r2: number }[] };
export type Experiments = { effects: Effect[]; models: Experiment[] };
export type Pair = [number, number, number, number];

export const emptyFilters: Filters = {
  state: '', city: '', bedrooms: '', bathrooms: '', minPrice: '', maxPrice: '',
  minSqft: '', maxSqft: '', pet: '', amenity: '',
};

const codes = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY'.split(' ');
const names = 'Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|District of Columbia|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming'.split('|');
export const states = Object.fromEntries(codes.map((code, i) => [code, names[i]]));
export const stateByName = Object.fromEntries(codes.map((code, i) => [names[i], code]));

export const petLabels: Record<string, string> = {
  both: 'Cả chó và mèo', cats: 'Chỉ mèo', dogs: 'Chỉ chó', none: 'Cấm nuôi hoặc không ghi',
};

export const fmt = (v: number | null, digits = 0) => v === null || !Number.isFinite(v) ? '—' :
  v.toLocaleString('vi-VN', { maximumFractionDigits: digits, minimumFractionDigits: digits });
export const money = (v: number | null, digits = 0) => v === null || !Number.isFinite(v) ? '—' : '$' + fmt(v, digits);
export const percent = (v: number, digits = 1) => (v > 0 ? '+' : '') + fmt(v, digits) + '%';
export const pValue = (v: number) => v < 0.001 ? '< 0,001' : fmt(v, 3);

const fieldNames: Record<string, string> = {
  price: 'Giá thuê', square_feet: 'Diện tích', city_key: 'Thành phố / bang', cityname: 'Thành phố',
  state: 'Bang', city: 'Thành phố', bedrooms: 'Phòng ngủ', bathrooms: 'Phòng tắm', id: 'Mã tin',
  latitude: 'Vĩ độ', longitude: 'Kinh độ', source: 'Nguồn', time: 'Thời điểm', datetime: 'Ngày đăng',
  month: 'Tháng đăng', price_per_sqft: 'Giá / ft²', log_sqft: 'Log diện tích', log_price: 'Log giá thuê',
  has_amenities: 'Có liệt kê tiện nghi', num_amenities: 'Số tiện nghi', num_pets_allowed: 'Số loại thú cưng',
  amenities: 'Tiện nghi', amenity: 'Tiện nghi', pet: 'Thú cưng', pets_allowed: 'Chính sách thú cưng',
  rank_sqft: 'Hạng diện tích', rank_amenity: 'Hạng tiện nghi', rank_price_per_sqft: 'Hạng giá / ft²',
  value_score: 'Điểm T', title: 'Tiêu đề', body: 'Nội dung', address: 'Địa chỉ', currency: 'Tiền tệ',
  price_display: 'Giá hiển thị', price_type: 'Kỳ thanh toán', category: 'Danh mục', fee: 'Phí',
  has_photo: 'Tình trạng ảnh', photo_No: 'Không ảnh', photo_Thumbnail: 'Ảnh thu nhỏ', photo_Yes: 'Có ảnh',
  pets_Cats: 'Chỉ mèo', pets_Dogs: 'Chỉ chó', pets_Cats_Dogs: 'Cả chó và mèo', pets_None: 'Cấm nuôi hoặc không ghi',
  minPrice: 'Giá từ', maxPrice: 'Giá đến', minSqft: 'Diện tích từ', maxSqft: 'Diện tích đến',
};
const amenityNames: Record<string, string> = {
  parking: 'Chỗ đỗ xe', dishwasher: 'Máy rửa bát', pool: 'Hồ bơi', refrigerator: 'Tủ lạnh',
  patio_deck: 'Sân hiên', cable_or_satellite: 'Truyền hình cáp/vệ tinh', storage: 'Kho chứa đồ',
  gym: 'Phòng tập', internet_access: 'Internet', clubhouse: 'Nhà sinh hoạt chung',
  garbage_disposal: 'Máy xử lý rác', washer_dryer: 'Máy giặt/sấy', fireplace: 'Lò sưởi',
  playground: 'Sân chơi', ac: 'Điều hòa', elevator: 'Thang máy', tennis: 'Sân tennis',
  gated: 'Khu có cổng', wood_floors: 'Sàn gỗ', hot_tub: 'Bồn tắm nước nóng',
  basketball: 'Sân bóng rổ', tv: 'TV', view: 'Tầm nhìn', doorman: 'Nhân viên giữ cửa',
  alarm: 'Báo động', golf: 'Sân golf', luxury: 'Hạng sang',
};
export function label(key: string) {
  return fieldNames[key] ?? (key.startsWith('am_') ? amenityNames[key.slice(3)] : undefined) ?? key;
}
export const modelLabel = (name: string) => name === 'Polynomial degree 3' ? 'Đa thức bậc 3' : name;
export function effectLabel(name: string) {
  if (name === 'Cats and dogs') return petLabels.both;
  if (name === 'Cats only') return petLabels.cats;
  if (name === 'Dogs only') return petLabels.dogs;
  return amenityNames[name.toLowerCase().replace(/[^a-z0-9]+/g, '_')] ?? name;
}

function sourceAmenityLabel(key: string) {
  const special: Record<string, string> = { price: 'Rent', square_feet: 'Area', city_key: 'City / state',
    cityname: 'City', price_per_sqft: 'Rent / ft²', am_ac: 'AC', am_tv: 'TV', am_patio_deck: 'Patio/Deck',
    am_cable_or_satellite: 'Cable or Satellite', id: 'Listing ID', log_sqft: 'Log area', log_price: 'Log rent' };
  return special[key] ?? key.replace(/^am_/, '').replaceAll('_', ' ').replace(/\b\w/g, c => c.toUpperCase());
}

const requests = new Map<string, Promise<unknown>>();
export function readData<T>(name: string): Promise<T> {
  if (!requests.has(name)) {
    requests.set(name, fetch(import.meta.env.BASE_URL + 'data/' + name + '.json')
      .then(r => {
        if (!r.ok) throw new Error('Không tải được ' + name + ' (' + r.status + ')');
        return r.json();
      })
      .catch(e => { requests.delete(name); throw e; }));
  }
  return requests.get(name) as Promise<T>;
}

export function normalize(snapshot: Snapshot): Row[] {
  return snapshot.rows.map((values, i) => {
    const r: Row = Object.fromEntries(snapshot.columns.map((key, j) => [key, values[j]]));
    r._row = i + 1;
    if ('cityname' in r) {
      r.city_key = r.cityname && r.state ? r.cityname + '|' + r.state : null;
      const pets = String(r.pets_allowed ?? '').toLowerCase();
      r._pet = pets.includes('cats') && pets.includes('dogs') ? 'both' :
        pets.includes('cats') ? 'cats' : pets.includes('dogs') ? 'dogs' : 'none';
    } else {
      r._pet = r.pets_Cats_Dogs ? 'both' : r.pets_Cats ? 'cats' : r.pets_Dogs ? 'dogs' : 'none';
    }
    return r;
  });
}

export const cityLabel = (v: Cell) => typeof v === 'string' ? v.replace('|', ', ') : 'Không rõ';
export const cityOnly = (v: Cell) => typeof v === 'string' ? v.split('|')[0] : 'Không rõ';
export const amenitiesText = (r: Row, fields: string[]) => typeof r.amenities === 'string' ? r.amenities :
  fields.filter(k => r[k] === 1).map(label).join(', ');

export function filterRows(rows: Row[], f: Filters) {
  const ranges = [['price', f.minPrice, f.maxPrice], ['square_feet', f.minSqft, f.maxSqft]] as const;
  return rows.filter(r => (!f.state || f.state === r.state) && (!f.city || f.city === r.city_key)
    && (!f.bedrooms || f.bedrooms === String(r.bedrooms)) && (!f.bathrooms || f.bathrooms === String(r.bathrooms))
    && (!f.pet || f.pet === r._pet) && (!f.amenity || r[f.amenity] === 1
      || (typeof r.amenities === 'string' && r.amenities.split(',').some(a => a.trim().toLowerCase() === sourceAmenityLabel(f.amenity).toLowerCase())))
    && ranges.every(([field, lo, hi]) => (!lo && !hi) ||
      (typeof r[field] === 'number' && (!lo || r[field] >= +lo) && (!hi || r[field] <= +hi))));
}

export function invalidFilters(f: Filters) {
  const values = [f.minPrice, f.maxPrice, f.minSqft, f.maxSqft];
  return values.some(v => v !== '' && (!Number.isFinite(Number(v)) || Number(v) < 0))
    || !!(f.minPrice && f.maxPrice && +f.minPrice > +f.maxPrice)
    || !!(f.minSqft && f.maxSqft && +f.minSqft > +f.maxSqft);
}

export const numbers = (rows: Row[], key: string) => rows.map(r => r[key]).filter((v): v is number => typeof v === 'number');
export const mean = (values: number[]) => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
export const sorted = (values: number[]) => [...values].sort((a, b) => a - b);
export function quantile(ascending: number[], q: number) {
  if (!ascending.length) return null;
  const i = q * (ascending.length - 1), j = Math.floor(i);
  return ascending[j] + (ascending[Math.ceil(i)] - ascending[j]) * (i - j);
}
export const median = (v: number[]) => quantile(sorted(v), .5);

export function group(rows: Row[], key: string) {
  const groups = new Map<string, Row[]>();
  for (const r of rows) {
    if (r[key] === null || r[key] === undefined) continue;
    const k = String(r[key]);
    const bucket = groups.get(k);
    if (bucket) bucket.push(r);
    else groups.set(k, [r]);
  }
  return groups;
}

export function locations(rows: Row[], field: string) {
  return Array.from(group(rows, field), ([key, data]) => ({
    key, data, n: data.length, avg: mean(numbers(data, 'price')) ?? 0,
    median: median(numbers(data, 'price')) ?? 0, sqft: mean(numbers(data, 'price_per_sqft')) ?? 0,
    score: median(numbers(data, 'value_score')) ?? 0,
  }));
}

export function histogram(values: number[], count = 24) {
  if (!values.length) return [];
  const v = sorted(values);
  const min = v[0], max = v.at(-1)!;
  const width = (max - min || 1) / count;
  const bins = Array.from({ length: count }, (_, i) => [min + i * width, min + (i + 1) * width, 0]);
  for (const x of v) bins[Math.min(count - 1, Math.floor((x - min) / width))][2]++;
  return bins;
}

export function ranks(values: number[]) {
  const order = values.map((_, i) => i).sort((a, b) => values[a] - values[b]);
  const result = values.map(() => 0);
  for (let i = 0; i < order.length;) {
    let j = i + 1;
    while (j < order.length && values[order[j]] === values[order[i]]) j++;
    for (let at = i; at < j; at++) result[order[at]] = (i + j + 1) / 2;
    i = j;
  }
  return result;
}

export function pearson(xs: number[], ys: number[]) {
  const mx = mean(xs), my = mean(ys);
  if (mx === null || my === null || xs.length < 2) return null;
  let cov = 0, sx = 0, sy = 0;
  xs.forEach((x, i) => { const dx = x - mx, dy = ys[i] - my; cov += dx * dy; sx += dx * dx; sy += dy * dy; });
  return sx && sy ? cov / Math.sqrt(sx * sy) : null;
}

export function csv(rows: Row[], columns: string[]) {
  const cell = (value: Cell | undefined) => {
    let s = String(value ?? '');
    if (typeof value === 'string' && /^[\s]*[=+\-@\t\r]/.test(s)) s = "'" + s;
    return '"' + s.replaceAll('"', '""') + '"';
  };
  return [columns.map(cell).join(','), ...rows.map(r => columns.map(k => cell(r[k])).join(','))].join('\r\n');
}

export function downloadCsv(rows: Row[], columns: string[], name: string) {
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv(rows, columns)], { type: 'text/csv;charset=utf-8' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

