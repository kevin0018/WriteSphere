# Integración continua

GitHub Actions ejecuta tres comprobaciones en cada pull request y en cada push a
`main`. El workflow solo tiene permisos de lectura y no despliega la aplicación.

| Comprobación | Qué ejecuta |
| --- | --- |
| Backend | Maven Wrapper con Java 25; pruebas unitarias y de integración con un PostgreSQL 18.7 aislado. |
| Frontend | Instalación con el lockfile de pnpm, pruebas de Vitest y build SSR de producción, con la versión de Node del proyecto. |
| Navegador | En Compose local, Chromium registra a una autora, crea y publica una obra, comprueba el título, la firma y el texto con JavaScript desactivado, y verifica que retirar la obra devuelve un 404. El segundo recorrido prueba el seguimiento, los avisos, las colecciones, los comentarios y los reposts con cuentas distintas. |

Las pruebas de navegador crean cuentas, obras y reportes. Usa un entorno local desechable.
Si el servidor SSR usa otro puerto, indica el número en `WRITESPHERE_TEST_PORT` (4000 por defecto).

```sh
docker compose up --build -d --wait
cd tests/browser
npm ci
npx playwright install chromium
npm test
```

En CI, el volumen descartable se elimina al terminar; si falla la comprobación,
los logs de Compose quedan en la ejecución de GitHub Actions.
