# Movie Finder

Aplicación Angular para buscar películas y series usando la API de TMDB. Permite filtrar por tipo, paginar resultados, ver el detalle y guardar favoritos en el navegador.

**Demo:** https://movie-finder-yz9q.vercel.app

## Funcionalidades

- Búsqueda de películas, series o ambos
- Exploración con filtros avanzados: fecha o década, país de origen, idioma original, duración, géneros, nota y votos mínimos, orden, plataforma en España, edad recomendada, estado de serie, póster y contenido adulto
- Filtros guardados en la URL para compartir búsquedas
- Normalización de resultados de TMDB
- Paginación de resultados
- Páginas de detalle dinámicas
- Favoritos persistentes con `localStorage`
- Estado de búsqueda persistente durante la sesión
- Estados de carga, error y resultados vacíos
- SSR con Angular

## Stack

- Angular 21
- TypeScript
- RxJS
- SCSS
- TMDB API
- Vitest

## Desarrollo local

Requisitos: Node.js 20 o superior y npm.

```bash
npm install
npm start
```

Abre http://localhost:4200 en el navegador.

La clave de TMDB usada por el frontend se configura en `src/environments/environment.ts` y `src/environments/environment.development.ts`. Al ser una aplicación de navegador, esa clave es visible para el cliente; conviene restringirla en TMDB cuando sea posible.

## Comprobaciones

```bash
npm run typecheck
npm test
npm run build
```

## Estructura

```text
src/app/core/      Modelos y servicios
src/app/features/  Home, detalle y favoritos
src/app/shared/    Componentes reutilizables
src/environments/  Configuración por entorno
```
