// Synthetic fixtures for isolated browser tests only. Not imported by application code.
import http from 'node:http';
const id = (n) => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const fixturePort = Number(process.env.UX_FIXTURE_PORT || 54329);
const companyId = id(1),
  userId = id(2);
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
const stamp = `${today}T15:00:00Z`;
const names = [
  'Valentina Torres',
  'Camila Mendoza',
  'Lucía Fernández',
  'Isabella Rojas',
  'Mariana Flores',
  'Daniela Castro',
  'Sofía Vargas',
  'Antonella Silva',
  'Paula Herrera',
  'Renata Campos',
  'Gabriela León',
  'María José Salas',
  'Andrea Núñez',
  'Natalia Ruiz',
  'Alejandra Soto',
  'Elena Paz',
];
const clients = names.map((name, i) => ({
  id: id(100 + i),
  company_id: companyId,
  name,
  phone: `519${String(10000000 + i).padStart(8, '0')}`,
  email: `cliente${i + 1}@example.com`,
  document_number: `700000${String(i).padStart(2, '0')}`,
  birthday: null,
  is_archived: false,
  created_at: stamp,
  total_visits: [12, 8, 3, 1, 6, 4][i % 6],
  total_spent: [1680, 960, 420, 120, 780, 560][i % 6],
  last_visit_at: stamp,
  last_service_name: [
    'Limpieza facial profunda',
    'Masaje relajante',
    'Diseño de cejas',
    'Manicure spa',
  ][i % 4],
  customer_segment: ['VIP', 'Frecuente', 'Nuevo', 'En Riesgo', 'Ocasional', 'Perdido'][i % 6],
  opt_in_source: ['Instagram', 'Recomendación', 'Google / Google Maps'][i % 3],
  allergies_and_conditions: '',
  preferences: '',
  internal_notes: '',
  tags: [],
}));
const services = [
  'Limpieza facial profunda',
  'Masaje relajante',
  'Diseño de cejas',
  'Manicure spa',
].map((name, i) => ({
  id: id(200 + i),
  company_id: companyId,
  name,
  description: 'Una experiencia de bienestar y cuidado personalizado.',
  price: [140, 120, 45, 65][i],
  min_price: 40,
  promo_price: null,
  duration_days: 15,
  care_instructions: 'Mantén la piel hidratada.',
  care_image_url: null,
  is_active: true,
  created_at: stamp,
  updated_at: stamp,
}));
const staff = ['Carolina Vega', 'Andrea Díaz', 'María López'].map((name, i) => ({
  id: id(300 + i),
  company_id: companyId,
  name,
  role: 'Especialista',
  is_active: true,
}));
const visits = clients.slice(0, 8).map((c, i) => ({
  id: id(400 + i),
  company_id: companyId,
  contact_id: c.id,
  service_id: services[i % 4].id,
  staff_id: staff[i % 3].id,
  visit_date: `${today}T${String(14 + i).padStart(2, '0')}:00:00Z`,
  scheduled_date: today,
  duration_minutes: 60,
  status: [
    'completado',
    'completado',
    'en_curso',
    'agendado',
    'agendado',
    'agendado',
    'agendado',
    'cancelado',
  ][i],
  price_charged: services[i % 4].price,
  payment_status: i < 2 ? 'pagado' : 'pendiente',
  debt_due_date: null,
  completed_at: i < 2 ? stamp : null,
  notes: '',
  created_at: stamp,
  care_sent: i < 2,
  follow_up_date: null,
  follow_up_sent: false,
  crm_marketing_contacts: c,
  spa_services: services[i % 4],
  spa_staff: staff[i % 3],
}));
const company = {
  id: companyId,
  name: 'Aura · Estudio de bienestar',
  status: 'activa',
  plan_type: 'anual',
  subscription_start_at: '2026-01-01T00:00:00Z',
  subscription_end_at: '2030-01-01T00:00:00Z',
  is_demo: false,
  settings: {
    timezone: 'America/Lima',
    payment_methods: ['efectivo', 'yape', 'plin', 'tarjeta'],
    auto_messages: { careEnabled: true, followUpEnabled: true },
  },
};
const user = {
  id: userId,
  aud: 'authenticated',
  role: 'authenticated',
  email: 'equipo@example.com',
  email_confirmed_at: stamp,
  confirmed_at: stamp,
  created_at: stamp,
  app_metadata: { provider: 'email', providers: ['email'] },
  user_metadata: {},
  identities: [],
};
const jwt = `${Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url')}.${Buffer.from(JSON.stringify({ sub: userId, aud: 'authenticated', role: 'authenticated', exp: Math.floor(Date.now() / 1000) + 86400, iat: Math.floor(Date.now() / 1000), email: user.email })).toString('base64url')}.fixture-signature`;
export const session = {
  access_token: jwt,
  refresh_token: 'fixture-refresh',
  token_type: 'bearer',
  expires_in: 86400,
  expires_at: Math.floor(Date.now() / 1000) + 86400,
  user,
};
const tables = {
  profiles: [{ id: userId, role: 'owner', company_id: companyId }],
  companies: [company],
  crm_marketing_contacts: clients,
  spa_services: services,
  spa_staff: staff,
  spa_visits: visits,
  spa_staff_services: staff.flatMap((s) =>
    services.map((v) => ({ staff_id: s.id, service_id: v.id })),
  ),
  spa_payments: visits.slice(0, 2).map((v, i) => ({
    id: id(500 + i),
    company_id: companyId,
    visit_id: v.id,
    amount: v.price_charged,
    payment_method: 'yape',
    payment_date: stamp,
    created_at: stamp,
  })),
  crm_wa_campaigns: [],
  crm_wa_queue: [],
  wa_sessions: [],
  spa_products: [],
  spa_staff_schedules: [],
  spa_staff_blocks: [],
  spa_follow_ups: [],
  spa_visit_events: [],
};
http
  .createServer(async (req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Expose-Headers', 'Content-Range');
    res.setHeader('content-type', 'application/json');
    if (req.method === 'OPTIONS') {
      res.end();
      return;
    }
    const url = new URL(req.url, 'http://127.0.0.1:54329');
    let body = '';
    for await (const chunk of req) body += chunk;
    let data = [];
    if (url.pathname === '/fixture-session') {
      data = session;
    } else if (url.pathname.startsWith('/auth/v1/user')) data = user;
    else if (url.pathname.startsWith('/auth/v1/token')) data = session;
    else if (url.pathname.includes('/rpc/')) {
      const rpc = url.pathname.split('/').at(-1);
      if (rpc === 'rpc_get_my_access_context')
        data = [
          {
            user_id: userId,
            company_id: companyId,
            app_role: 'owner',
            company_status: 'activa',
            plan_type: 'anual',
            subscription_end_at: company.subscription_end_at,
            timezone: 'America/Lima',
            is_demo: false,
          },
        ];
      else if (rpc === 'rpc_get_clients_metrics') data = clients;
      else if (rpc === 'rpc_get_spa_dashboard')
        data = {
          metrics: {
            clients_today: 8,
            revenue_today: 780,
            total_clients: 128,
            auto_messages_7d: 46,
            recovered_clients: 12,
            pending_messages: 3,
          },
          recent_activity: visits.slice(0, 5).map((v) => ({
            ...v,
            contact_name: v.crm_marketing_contacts.name,
            contact_phone: v.crm_marketing_contacts.phone,
            service_name: v.spa_services.name,
          })),
          chart_data: Array.from({ length: 7 }, (_, i) => ({
            date: new Date(Date.now() - (6 - i) * 86400000).toISOString().slice(0, 10),
            revenue: [320, 480, 280, 640, 540, 920, 780][i],
            visits: [3, 4, 3, 6, 5, 9, 8][i],
          })),
        };
      else if (rpc.startsWith('rpc_upsert')) data = { success: true };
      else if (rpc === 'rpc_get_unique_tags') data = [];
      else data = [];
    } else if (url.pathname.startsWith('/rest/v1/')) {
      const table = url.pathname.split('/').at(-1);
      data = [...(tables[table] ?? [])];
      for (const [key, filter] of url.searchParams) {
        if (['select', 'order', 'limit', 'offset'].includes(key)) continue;
        const split = filter.indexOf('.');
        const op = filter.slice(0, split),
          val = filter.slice(split + 1);
        if (op === 'eq') data = data.filter((x) => String(x[key]) === val);
        if (op === 'in') {
          const vals = val.replace(/[()]/g, '').split(',');
          data = data.filter((x) => vals.includes(String(x[key])));
        }
      }
      const total = data.length;
      const offset = Number(url.searchParams.get('offset') || 0);
      const limit = Number(url.searchParams.get('limit') || 1000);
      data = data.slice(offset, offset + limit);
      res.setHeader('Content-Range', `${offset}-${Math.max(offset, data.length - 1)}/${total}`);
      if (req.headers.accept?.includes('application/vnd.pgrst.object+json')) data = data[0] ?? null;
    }
    res.end(JSON.stringify(data));
  })
  .listen(fixturePort, '127.0.0.1', () =>
    console.log(`Isolated fixture API ready on ${fixturePort} (synthetic data only)`),
  );
