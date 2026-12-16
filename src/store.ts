import {reactive,ref,toRaw,computed,watch} from 'vue'
import {get,set} from 'idb-keyval'
import Papa from 'papaparse'
import {seed,SimulatedTelemetryProvider,operator,requireThat,log,classes,ROUTES,type Store} from './domain'
export const s=reactive(seed())
export const sim=new SimulatedTelemetryProvider(s)
export const vehicle=computed(()=>s.fleet[s.selected])
export const can=computed(()=>operator(s))
export const open=computed(()=>s.incidents.filter(x=>x.status!=='RESOLVED'))
export const warning=ref(''),error=ref(''),dialog=ref(''),query=ref(''),page=ref(''),mode=ref('2D'),tour=ref(-1)
export const roles=['Guest','Tenant Admin','Dispatcher','Driver','Customer','Auditor']
export const screens=['Overview','Map','Shipments','Dispatch','Fleet','Trips','Alerts','Rules','Analytics','Replay','Audit','Settings']
export const allowed=computed(()=>({Guest:['Overview','Map','Settings'],Driver:['Trips','Settings'],Customer:['Shipments','Settings'],Auditor:screens.filter(x=>x!=='Dispatch')} as Record<string,string[]>)[s.role]||screens)
export function go(p:string,search=''){
 query.value=search
 location.hash=p.toLowerCase()
 sync()
}
function sync(){
 const hash=location.hash.slice(1).toLowerCase()
 const target=screens.find(x=>x.toLowerCase()===hash)
 page.value=hash?(target&&allowed.value.includes(target)?target:allowed.value[0]):''
 if(hash&&page.value!==target)history.replaceState(null,'','#'+page.value.toLowerCase())
 dialog.value=''
}
export function locate(i:number,view='2D'){s.selected=i;mode.value=view;go('Map')}
export function csv(name:string,rows:object[]){download(name+'.csv',Papa.unparse(rows,{escapeFormulae:/^[\s\u0000-\u001f]*[=+@|\-]/}),'text/csv;charset=utf-8')}
export function download(name:string,data:string,type='application/json'){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
}
export function restore(data:Store){
 requireThat(data.version===3&&roles.includes(data.role)&&[1,2,4].includes(data.scale)&&data.fleet.length===20&&data.fleet.every((v,i)=>v.i===i&&v.id===seed().fleet[i].id&&classes.includes(v.type)&&ROUTES[v.route]&&Number.isFinite(v.distance))&&data.fleet[data.selected]&&Number.isFinite(data.now)&&Object.keys(seed()).every(k=>Array.isArray(seed()[k as keyof Store])?Array.isArray(data[k as keyof Store]):typeof data[k as keyof Store]===typeof seed()[k as keyof Store])&&data.shipments.every(x=>ROUTES[x.route]&&x.weight>0&&(!x.trip||data.trips.some(t=>t.id===x.trip)))&&data.trips.every(t=>data.fleet.some(v=>v.id===t.vehicle)&&t.ids.every(id=>data.shipments.some(a=>a.id===id))),'Invalid backup')
 Object.assign(s,data)
}
const key='atlas-v3'
let pending=false,blocked=false
export async function save(){
 if(blocked||pending)return
 pending=true
 queueMicrotask(async()=>{pending=false;try{await set(key,toRaw(s))}catch{warning.value='Temporary session'}})
}
export async function boot(){
 try{const data=await get<Store>(key);if(data)restore(data)}catch{warning.value='Temporary session';blocked=true}
 sync();window.addEventListener('hashchange',sync)
 watch(()=>[s.role,s.lang,s.base,s.selected,s.compact,s.quality,s.motion,s.scale,s.offline,s.playing,...s.layers,s.audit.length],()=>{if(blocked&&s.audit.at(0)?.action==='Reset'){blocked=false;warning.value=''}save()})
 sim.subscribe(save)
 let interval=0
 function run(){
 clearInterval(interval)
 if(!document.hidden)interval=window.setInterval(()=>sim.pulse(),1000)
 }
 document.addEventListener('visibilitychange',run);window.addEventListener('pageshow',run);window.addEventListener('pagehide',()=>clearInterval(interval));run()
}
export function action(name:string,id:string,detail=''){requireThat(can.value);log(s,name,id,detail)}
export function fail(e:unknown){error.value=e instanceof Error?e.message:String(e)}
export function t(en:string,id?:string){return s.lang==='EN'?en:id||dict[en]||en}
const dict:Record<string,string>={
 Overview:'Ringkasan',Map:'Peta',Shipments:'Pengiriman',Dispatch:'Penugasan',Fleet:'Armada',Trips:'Perjalanan',Alerts:'Insiden',Rules:'Aturan',Analytics:'Analitik',Replay:'Putar ulang',Audit:'Audit',Settings:'Pengaturan',Guest:'Tamu',Dispatcher:'Koordinator',Driver:'Pengemudi',Customer:'Pelanggan',Search:'Cari',Status:'Status',All:'Semua',Save:'Simpan',Edit:'Ubah',Delete:'Hapus',Cancel:'Batalkan',Close:'Tutup',Next:'Lanjut',Back:'Kembali',Finish:'Selesai',Start:'Mulai',Reset:'Atur ulang',New:'Baru',Export:'Ekspor',Import:'Impor',Details:'Detail',History:'Riwayat',Vehicle:'Kendaraan',Vehicles:'Kendaraan',Routes:'Rute',Hubs:'Simpul',Buildings:'Bangunan',Traffic:'Lalu lintas',Geofences:'Batas area',Street:'Jalan',Satellite:'Satelit',Layers:'Lapisan',Follow:'Ikuti',Chase:'Kejar',Front:'Depan',Side:'Samping',Moving:'Bergerak',Stopped:'Berhenti',Available:'Tersedia',Maintenance:'Perawatan',Scenario:'Skenario',Congestion:'Macet',Stop:'Berhenti','Signal loss':'Sinyal hilang',Deviation:'Penyimpangan',Temperature:'Suhu',Speed:'Kecepatan',Dwell:'Waktu diam',Delay:'Keterlambatan',Warning:'Peringatan',Critical:'Kritis',Conflict:'Konflik data',Capacity:'Kapasitas',Origin:'Asal',Corridor:'Koridor',Window:'Jendela waktu',Cargo:'Muatan',Assigned:'Ditugaskan',Fault:'Gangguan',General:'Umum',Cold:'Dingin',Liquid:'Cair',Weight:'Berat',Client:'Pelanggan',Note:'Catatan',Pickup:'Penjemputan',Loaded:'Dimuat',Driving:'Dalam perjalanan',Arrived:'Tiba',Unloaded:'Dibongkar',DRAFT:'Draf',READY:'Siap',ASSIGNED:'Ditugaskan',IN_TRANSIT:'Dalam perjalanan',DELIVERED:'Terkirim',CANCELLED:'Dibatalkan',OPEN:'Terbuka',ACKNOWLEDGED:'Ditangani',RESOLVED:'Selesai',Hold:'Tahan',Release:'Lepas',Clear:'Bersihkan',Confirm:'Konfirmasi',Retry:'Coba lagi',Pause:'Jeda',Play:'Putar',Step:'Langkah','Temporary session':'Sesi sementara · penyimpanan gagal','Invalid backup':'Cadangan tidak valid','Invalid shipment':'Pengiriman tidak valid','No data':'Tidak ada data',Recipient:'Penerima',Fuel:'Bahan bakar',Battery:'Baterai',Signal:'Sinyal',Telemetry:'Telemetri',Date:'Tanggal',Severity:'Prioritas',Load:'Beban',Duration:'Durasi',Refresh:'Muat ulang',Language:'Bahasa',Motion:'Gerak',Quality:'Kualitas',Compact:'Ringkas',Outbox:'Antrean',Service:'Servis',Selected:'Terpilih',Class:'Kelas',Distance:'Jarak',Time:'Waktu',Actions:'Tindakan',Actor:'Pelaku',Summary:'Ringkasan',container:'peti kemas',box:'boks',reefer:'pendingin',tanker:'tangki',cargo:'kargo'
}
