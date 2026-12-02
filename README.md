# Informe BCRA + ARCA + BORA

Consulta unificada por **DNI, CUIT o CUIL**. Reúne en un solo informe, con exportación a PDF:

- **Identidad y domicilios**: Padrón ARCA Alcance 13 (`ws_sr_padron_a13`).
- **Situación fiscal**: constancia de inscripción de ARCA (`ws_sr_constancia_inscripcion`), con régimen, categoría de monotributo y su tope, actividades e impuestos.
- **Situación crediticia**: Central de Deudores del BCRA (deuda actual, historial de 24 meses y cheques rechazados).
- **Boletín Oficial**: menciones en 2ª y 3ª sección (Sociedades y Edictos).
- **Score estimado** (1–999): indicador propio calculado localmente. No es un score oficial.

Si una fuente no responde, el informe se genera igual con las demás.

> Proyecto personal, pensado para correr **en tu propia máquina** con **tu propio certificado de ARCA**. No incluye credenciales ni datos de nadie.

## Requisitos

- Node.js 22 o superior
- [pnpm](https://pnpm.io)
- OpenSSL disponible en el `PATH` (firma el pedido de autenticación a ARCA)
- Un CUIT con clave fiscal, para obtener el certificado digital

## Configurar ARCA (una sola vez)

La consulta al padrón requiere un certificado digital de **producción** asociado a dos web services. Este proyecto usa el WSAA de producción: los certificados de homologación (WSASS) no sirven.

1. **Generá la clave privada y el pedido de certificado (CSR)**. Reemplazá el nombre y el CUIT:

   ```bash
   mkdir -p certs
   openssl genrsa -out certs/privada.key 2048
   openssl req -new -key certs/privada.key \
     -subj "/C=AR/O=TU_NOMBRE/CN=informe-bcra-arca/serialNumber=CUIT 20123456789" \
     -out certs/pedido.csr
   ```

   Guardá `privada.key` en un lugar seguro y no la compartas nunca.

2. **Habilitá "Administración de Certificados Digitales"**: ingresá a ARCA con clave fiscal, abrí el *Administrador de Relaciones de Clave Fiscal* y agregá una relación nueva en *ARCA > Servicios interactivos > Administración de Certificados Digitales*. Las guías piden un nivel de seguridad de clave fiscal 3 o superior.

3. **Creá el certificado**: en esa aplicación, creá un certificado nuevo con un alias, pegá el contenido de `certs/pedido.csr` y descargá el certificado. Guardalo como `certs/certificado.crt`.

4. **Asociá el certificado a los dos servicios**: en el *Administrador de Relaciones*, *Nueva relación*, elegí *ARCA > Web Services* y autorizá, con el alias de tu certificado, cada uno de estos servicios:
   - `ws_sr_padron_a13` (Consulta de Padrón Alcance 13)
   - `ws_sr_constancia_inscripcion` (Consulta de Padrón Constancia de Inscripción)

5. **Verificá la configuración** con `pnpm doctor` (ver más abajo).

Las pantallas de ARCA cambian con el tiempo. Documentación oficial:
[certificados digitales](https://www.arca.gob.ar/ws/programadores/certificados-digitales.asp) ·
[WSAA](https://www.arca.gob.ar/ws/documentacion/wsaa.asp) ·
[catálogo de web services](https://www.arca.gob.ar/ws/documentacion/catalogo.asp)

## Instalación y uso

```bash
git clone <url-del-repo>
cd consultas-bcra-arca
pnpm install

cp .env.example .env     # completá ARCA_CUIT
pnpm doctor              # revisa CUIT, OpenSSL, certificado y vigencia
pnpm dev                 # compila el paquete compartido y levanta API + web
```

- Web: <http://localhost:5173>
- API: <http://localhost:3000> (`GET /api/report/:identificador`)

## Variables de entorno

Se leen del archivo `.env` en la raíz del proyecto.

| Variable | Obligatoria | Descripción |
|---|---|---|
| `ARCA_CUIT` | Sí | CUIT del titular del certificado (11 dígitos). Es el "representado" en las consultas. |
| `ARCA_CERT` | No | Ruta del certificado. Por defecto `certs/certificado.crt`. Las rutas relativas cuentan desde la raíz del proyecto. |
| `ARCA_KEY` | No | Ruta de la clave privada. Por defecto `certs/privada.key`. |
| `PORT` | No | Puerto de la API. Por defecto `3000`. |
| `RATE_LIMIT_MAX` | No | Consultas permitidas por IP en cada ventana. Por defecto `10`. Con `0` se desactiva el límite. |
| `RATE_LIMIT_WINDOW_SECONDS` | No | Duración de la ventana en segundos. Por defecto `60`. |
| `BCRA_INSECURE_TLS` | No | Con `true` se desactiva la verificación del certificado TLS de `api.bcra.gob.ar`. Solo si falla por un error de certificado. Menos seguro. |

## Comandos

| Comando | Qué hace |
|---|---|
| `pnpm dev` | Compila `@informe/shared` y levanta API y web en modo desarrollo. |
| `pnpm dev:api` / `pnpm dev:web` | Levanta solo la API o solo la web. |
| `pnpm test` | Compila la API y corre sus tests (`node --test`). |
| `pnpm doctor` | Diagnóstico del entorno (CUIT, OpenSSL, certificado y vigencia). |
| `pnpm monotributo:update` | Actualiza las escalas de monotributo desde la página de ARCA. |

## Escalas de monotributo

Los topes por categoría están en [`packages/shared/data/monotributo-escalas.json`](packages/shared/data/monotributo-escalas.json), con su fecha de vigencia. ARCA los actualiza cada semestre por inflación. Para ponerlos al día:

```bash
pnpm monotributo:update --dry-run   # muestra la escala publicada sin guardar
pnpm monotributo:update             # la guarda y regenera el archivo TypeScript
```

El script lee la tabla de <https://www.afip.gob.ar/Monotributo/categorias.asp> y aborta sin escribir nada si el formato cambió. Si no puede descargar la página, guardala con Ctrl+S y usá `--file ruta/al/archivo.html`.

## Estructura

```
apps/api         API Express (adapters de ARCA, BCRA y BORA, y la fachada del informe)
apps/web         Interfaz React + Vite + Tailwind
packages/shared  Tipos, cálculo de CUIL, scoring y escalas de monotributo
scripts          doctor.js y actualizar-monotributo.mjs
certs/           Tu certificado y clave (ignorados por git)
```

## Seguridad y privacidad

- `.env`, `certs/` y `ta_cache.json` (token de acceso a ARCA) están en `.gitignore`. Antes de publicar un fork, comprobá con `git check-ignore -v certs/privada.key .env ta_cache.json` que los tres figuren. Si alguna vez subís una clave privada, revocá el certificado en ARCA: borrarla del repositorio no la saca del historial.
- La aplicación **no tiene autenticación**. Está pensada para correr en local: no la expongas a internet.
- `/api/report` tiene un límite de consultas por IP (por defecto 10 por minuto, configurable con `RATE_LIMIT_MAX` y `RATE_LIMIT_WINDOW_SECONDS`) que protege tu cuenta de ARCA de bucles o errores. Usa un *sliding window counter* en memoria: se reinicia con el servidor y, al correr en local, funciona en la práctica como un límite global. Si algún día la ponés detrás de un proxy inverso, la IP que ve la API sería la del proxy.
- Por defecto se verifica el certificado TLS de BCRA. `BCRA_INSECURE_TLS=true` existe solo como salida si esa verificación falla.

## Limitaciones

- La información crediticia del BCRA se publica con un rezago habitual de 30 a 60 días.
- El Boletín Oficial se consulta interpretando el HTML de su buscador, así que puede romperse si el sitio cambia.
- El score es un indicador propio sin valor oficial.

## Aviso legal

- Este proyecto es una herramienta independiente de integración técnica y no posee afiliación ni respaldo oficial de ARCA, el Banco Central de la República Argentina (BCRA) ni el Boletín Oficial (BORA).
- El repositorio contiene únicamente código fuente; cada usuario debe gestionar sus propios certificados digitales y autorizaciones ante ARCA.
- La información consultada proviene en tiempo real de servicios públicos y Web Services oficiales. El uso y almacenamiento de los datos obtenidos es responsabilidad exclusiva de quien opera la aplicación, conforme a la Ley N° 25.326 de Protección de Datos Personales.

## Licencia

[MIT](LICENSE).
