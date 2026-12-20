# huawei-auth Specification

## Purpose
Autenticar la app frente a la pulsera Huawei con el protocolo HiChain (emparejamiento con PIN y reconexión con token), hasta obtener la clave de sesión que usa el codec para cifrar, sin depender de una plataforma concreta y sin exponer secretos.

## Requirements

### Requirement: Negociación de enlace

El sistema SHALL abrir la sesión con LinkParams (`0x01/0x01`, TLV `0x01..0x04` vacíos, sin cifrar ni slices) y SHALL leer de la respuesta: versión de protocolo, tamaño de slice, MTU, intervalo, versión de auth y nonce del servidor (tag `0x05`, bytes 1 y 2..17), `deviceSupportType`, `authAlgo`, `bondState` y `encryptMethod`, con los valores por defecto de Gadgetbridge para los tags ausentes. La salida MUST ser byte a byte idéntica a la de Gadgetbridge.

#### Scenario: Pedido de LinkParams idéntico a Gadgetbridge
- **WHEN** se serializa el pedido de LinkParams para un dispositivo BLE
- **THEN** la trama es `5A 00 0B 00 01 01 01 00 02 00 03 00 04 00 F1 3B`

#### Scenario: Respuesta de LinkParams
- **WHEN** se decodifica la respuesta del vector de Gadgetbridge
- **THEN** MTU es 0x14, versión de auth es 1 y el nonce del servidor son los 16 bytes que siguen

#### Scenario: Respuesta sin nonce
- **WHEN** la respuesta no trae el tag `0x05` o trae menos de 18 bytes
- **THEN** se rechaza con un error y no se continúa la autenticación

### Requirement: Selección del camino de autenticación

El sistema SHALL elegir el camino como Gadgetbridge: `deviceSupportType` 1, 3 o 4 → HiChain con `authMode` 4 si `deviceSupportType` es 4 y 2 si no; luego SecurityNegotiation (`0x01/0x33`, sin cifrar) y, si `authType` es `0x186A0` o HiChain3, HiChain. Los caminos no portados (HiChainLite, modo normal, PAKE) MUST rechazarse con un error explícito, nunca degradarse en silencio.

#### Scenario: Band con HiChain3
- **WHEN** LinkParams devuelve `deviceSupportType` 4 y SecurityNegotiation un `authType` HiChain3
- **THEN** el pedido de negociación lleva `authMode` 4, el modelo del teléfono, y se continúa por HiChain

#### Scenario: Camino no soportado
- **WHEN** `deviceSupportType` es 0 o 2, o `authType` es 1 o 2
- **THEN** la autenticación falla con un error que nombra el camino no soportado

### Requirement: Emparejamiento con PIN

En la primera conexión (sin token guardado) el sistema SHALL pedir el PIN (`0x01/0x2C`), descifrarlo con el secreto de digest que corresponde a la versión de auth (GCM si `encryptMethod` es 1, CBC si no) y correr HiChain con opCode 1, derivando la clave de SHA-256 del PIN en hex mayúsculas. Al terminar MUST entregar el `authToken` nuevo y correr de inmediato HiChain con opCode 2.

#### Scenario: Emparejamiento completo
- **WHEN** no hay token guardado y la pulsera completa los cuatro pasos de opCode 1 y luego los de opCode 2
- **THEN** el resultado trae el `authToken` descifrado del paso 3 y la clave de sesión del opCode 2

### Requirement: Reconexión con token

Con un token guardado el sistema SHALL correr HiChain con opCode 2 directamente (sin PIN ni paso 3) y derivar la clave de sesión con HKDF-SHA256 (`hichain_return_key`) sobre la clave del paso 3.

#### Scenario: Reconexión
- **WHEN** hay token guardado y la pulsera responde los pasos 1, 2 y 4
- **THEN** el resultado trae la clave de sesión de 32 bytes y ningún token nuevo

### Requirement: Verificación mutua

El sistema MUST verificar el token de la pulsera en el paso 1 y el `returnCodeMac` del paso 2 con comparación en tiempo constante, y MUST abortar ante un `errorCode` distinto de 0, un paso inesperado o un descifrado GCM fallido, sin reintentar con otra clave.

#### Scenario: Token de la pulsera incorrecto
- **WHEN** el token del paso 1 no coincide con el HMAC esperado (p. ej. PIN o token guardado equivocado)
- **THEN** la autenticación falla con un error y no se envía el paso 2

#### Scenario: Error informado por la pulsera
- **WHEN** una respuesta HiChain trae `errorCode` distinto de 0
- **THEN** la autenticación falla con un error que incluye el código

### Requirement: Aleatoriedad y secretos

Semillas, `isoSalt`, nonces y desafíos MUST salir de una fuente criptográfica (inyectable para tests). El sistema MUST NOT registrar ni serializar en errores el PIN, el `authToken`, la PSK ni las claves derivadas.

#### Scenario: Error sin secretos
- **WHEN** falla la verificación del token
- **THEN** el mensaje de error no contiene bytes del token, la PSK ni el PIN
