## Context

Port de la autenticación de Gadgetbridge (`b7bbf2c3b`): `DeviceConfig.LinkParams` / `SecurityNegotiation` / `PinCode` / `HiChain` (formato), `GetHiChainRequest` (máquina de pasos), `HuaweiSupportProvider.initializeDevice*` (elección del camino), `HuaweiCrypto.decryptPinCode` y `CryptoUtils` (SHA-256, HMAC, HKDF, GCM). Corre sobre el codec del change `huawei-codec`. La Band 10 usa HiChain clásico, no el PAKE de Honor (`supportsHiChainPake()` no está activo para su coordinator).

## Goals / Non-Goals

**Goals:** mismo cable que GB para los mismos insumos; lógica pura y testeable sin pulsera; secretos fuera de logs y errores.

**Non-Goals:** transporte BLE, persistencia del token, HiChainLite / modo normal / PAKE, descubrimiento de capacidades, configuración post-auth (cuenta Huawei, hora, etc.).

## Decisions

- **Puerto `AuthExchange`**: `(request) => Promise<Tlv>` con servicio, comando, TLV, si va en slices y un timeout sugerido (30 s para el primer paso de opCode 1, cuando el usuario confirma en la pulsera; 5 s el resto, como GB). Lo implementa el transporte de cada plataforma (ADR 0003). Todo el auth viaja sin cifrar; LinkParams además sin slices.
- **`HashFunctions` inyectadas** (SHA-256, HMAC-SHA256, HKDF-SHA256) con implementación WebCrypto, igual que `AesCipher`. El HKDF de GB es RFC 5869 estándar, así que WebCrypto `HKDF` sirve tal cual.
- **AAD opcional en `AesCipher`** (último parámetro): HiChain cifra con GCM + AAD (`hichain_iso_exchange`, `hichain_iso_result`, y el desafío al descifrar el token). Sin AAD el comportamiento del codec no cambia.
- **`authenticate()` decide `firstConnection` por la ausencia de token.** GB lo recibe de la UI de emparejamiento; acá la app decide pasando o no el token. Si el token guardado ya no vale (pulsera reseteada), falla la verificación del paso 1 y la app re-empareja: nunca se reintenta solo.
- **JSON de HiChain con el mismo orden de claves que GB** (Android `JSONObject` conserva el orden de inserción; JS también). Números como enteros, `requestId` como string decimal en el JSON y u64 BE en el tag `0x03`.
- **Hex en mayúsculas** (`GB.hexdump`): es la representación que se hashea para derivar la clave del PIN, así que el case cambia la clave.
- **Divergencias deliberadas respecto de GB:**
  - Aleatoriedad criptográfica para `seed`, `isoSalt`, nonces y desafío (GB usa `java.util.Random`).
  - Comparaciones de token y MAC en tiempo constante (GB usa `Arrays.equals`).
  - Los errores no incluyen el token calculado ni el recibido (GB los vuelca al log en hex).
  - Respuesta HiChain con un paso distinto del esperado → error (GB adopta el paso que llegue).

## Risks / Trade-offs

- [Sin vectores de HiChain ni SecurityNegotiation en GB] → simulador de pulsera en los tests, escrito desde el mismo código fuente; detecta incoherencias internas, no errores compartidos de interpretación. Queda `unverified` hasta una captura propia redacted.
- [Emparejar contra la Band 10 real crea un vínculo nuevo y puede desplazar a Huawei Health] → no se corre contra hardware en este change; requiere aprobación explícita y el procedimiento de `docs/PROGRESS.md`.
- [El token es un secreto de largo plazo] → el paquete solo lo devuelve; custodiarlo (Keystore) es responsabilidad del adaptador de la app.
