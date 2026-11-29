# Gastrelia — Gestión de Cenas Navideñas

Aplicación web progresiva (**PWA**) diseñada para **iPad en modo horizontal** y **iPhone**, pensada para organizar un negocio anual de cenas navideñas: temporadas, proveedores, insumos con versionamiento histórico de precios, cuaderno digital (notas + fotos), recetario con costeo, pedidos y contabilidad.

## Inicio rápido en local

```bash
npm install
npm run dev
```

Abre `http://localhost:3000`.  
Mientras no configures Supabase, Gastrelia funciona automáticamente en **modo local (`localStorage`)** precargado con datos de ejemplo de cenas navideñas para que puedas probar todas las pantallas al instante.

## Base de datos (`DB/`)

- [`DB/schema.sql`](./DB/schema.sql): esquema PostgreSQL completo y siempre actualizado.
- [`DB/migrations/`](./DB/migrations/): historial cronológico de migraciones (`migration-YYYY-MM-DD-*.sql`).

## Conectar la nube (Supabase + Vercel)

1. Crea un proyecto gratuito en [Supabase](https://supabase.com).
2. Ejecuta [`DB/schema.sql`](./DB/schema.sql) en el **SQL Editor** de Supabase (o aplica las migraciones con la Supabase CLI).
3. Copia `.env.example` a `.env.local` y pega tus credenciales (`NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
4. Conecta este repositorio en [Vercel](https://vercel.com) y configura las mismas variables de entorno.
5. En el **iPad** o **iPhone**, abre la URL en Safari → **Compartir** → **Agregar a pantalla de inicio** para usar Gastrelia a pantalla completa como app nativa.

## Hoja de ruta

- [x] **Fase 1:** Base PWA iPad/iPhone, Temporadas, Proveedores, Insumos, Versionamiento de Precios y Cuaderno Digital.
- [x] **Fase 2:** Recetario, sub-recetas, escalador de porciones, costeo automático y paquetes navideños.
- [x] **Fase 3:** Clientes, Pedidos, anticipos/entregas, resumen para WhatsApp y lista de compras automática.
- [x] **Fase 4:** Contabilidad (ingresos/egresos con tickets), hoja de cocina y comparativas anuales.
