// =====================================================================
//  Carga datos de prueba realistas en MockAPI.
//  Uso (desde la carpeta del proyecto):
//    node scripts/seed-reports.mjs          -> borra los falsos y crea los de ejemplo
//  Necesita Node 18 o superior (trae fetch incorporado).
// =====================================================================

const API = 'https://6b25b7c9b0d81f3ce2a12e3e.mockapi.io/api/v1/reports';

const VALID_STATUS = ['pendiente', 'revision', 'resuelto'];
const VALID_CATEGORY = ['bache', 'luminaria', 'basura', 'senaletica', 'agua'];

// Fecha de hace N horas, en formato ISO.
const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString();

const reports = [
  {
    title: 'Bache profundo frente al paradero',
    description: 'Bache de unos 40 cm en la pista derecha, justo donde se detienen las micros. Con lluvia se llena de agua y no se ve.',
    category: 'bache', priority: 'alta', status: 'pendiente',
    lat: -33.2217, lng: -70.6756, address: 'Condominio La Siembra, Colina', createdAt: hoursAgo(2),
  },
  {
    title: 'Luminaria apagada en el pasaje',
    description: 'El poste de la esquina lleva tres noches sin encender. El pasaje queda completamente oscuro.',
    category: 'luminaria', priority: 'media', status: 'revision',
    lat: -33.2236, lng: -70.6731, address: 'Aliwen, Colina', createdAt: hoursAgo(20),
  },
  {
    title: 'Microbasural junto al canal',
    description: 'Se acumulan bolsas de basura y escombros al lado del canal. Hay mal olor y aparecen perros buscando comida.',
    category: 'basura', priority: 'alta', status: 'pendiente',
    lat: -33.2195, lng: -70.6789, address: 'Colina', createdAt: hoursAgo(30),
  },
  {
    title: 'Señal Pare caída',
    description: 'La señal Pare del cruce está doblada en el suelo. Los autos pasan sin detenerse.',
    category: 'senaletica', priority: 'alta', status: 'resuelto',
    lat: -33.2252, lng: -70.6770, address: 'Colina', createdAt: hoursAgo(72),
  },
  {
    title: 'Fuga de agua en la vereda',
    description: 'Sale agua limpia desde una tapa de medidor desde ayer en la mañana. Ya se formó una poza en la vereda.',
    category: 'agua', priority: 'media', status: 'pendiente',
    lat: -33.4359, lng: -70.6418, address: 'Parque Forestal, Santiago', createdAt: hoursAgo(5),
  },
  {
    title: 'Baldosas sueltas en la plaza',
    description: 'Varias baldosas sueltas cerca de la pileta. Una persona mayor casi se cae esta mañana.',
    category: 'bache', priority: 'media', status: 'revision',
    lat: -33.4378, lng: -70.6504, address: 'Plaza de Armas, Santiago', createdAt: hoursAgo(26),
  },
  {
    title: 'Semáforo peatonal sin luz verde',
    description: 'El semáforo peatonal no muestra la luz verde. Los peatones cruzan sin saber cuándo es seguro.',
    category: 'senaletica', priority: 'alta', status: 'resuelto',
    lat: -33.4174, lng: -70.6073, address: 'Costanera Center, Providencia', createdAt: hoursAgo(96),
  },
  {
    title: 'Contenedor de basura desbordado',
    description: 'El contenedor de la esquina no se vacía desde el fin de semana y la basura está en la calle.',
    category: 'basura', priority: 'baja', status: 'resuelto',
    lat: -33.4256, lng: -70.6114, address: 'Providencia, Santiago', createdAt: hoursAgo(120),
  },
];

async function main() {
  // 1) Borrar los reportes inválidos (los que generó MockAPI con texto de relleno).
  const current = await (await fetch(API)).json();
  const invalid = current.filter(
    (r) => !VALID_STATUS.includes(r.status) || !VALID_CATEGORY.includes(r.category)
  );
  for (const r of invalid) {
    await fetch(`${API}/${r.id}`, { method: 'DELETE' });
    console.log(`Borrado:  ${r.title}`);
  }

  // 2) Crear los reportes de ejemplo (uno por uno, para no saturar la API).
  for (const r of reports) {
    const res = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...r, photo: '' }),
    });
    console.log(res.ok ? `Creado:   ${r.title}` : `Error ${res.status}: ${r.title}`);
  }

  console.log(`\nListo: ${invalid.length} borrados, ${reports.length} creados.`);
}

main().catch((err) => console.error('No se pudo conectar con MockAPI:', err.message));
