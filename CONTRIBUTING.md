# Contribuir

## Commits

[Conventional Commits](https://www.conventionalcommits.org/):

```
<type>(<scope>): <subject>
```

Tipos: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`. Header ≤100 caracteres, sin punto final. Scopes sugeridos: `mobile`, `api`, `web`, `contracts`, `protocols`, `algorithms`, `simulator`, `db`, `infra`, `docs`.

La validación automática (commitlint + Husky con Gitleaks, formato y lint en pre-commit) se configura en la Fase 1, junto con el `package.json` raíz.

## Nunca en un commit

Secretos, `.env*` (salvo `.env.example`), claves o credenciales BLE, MACs, datos de salud reales, capturas sin sanitizar, APKs decompiladas ni material propietario de Huawei. Copias de repos comunitarios van en `.research/` (gitignoreado).

## Antes de proponer trabajo nuevo

Este repo usa OpenSpec (`/opsx:propose`) para specs y changes: ver `docs/constitution.md` y `AGENTS.md` antes de escribir código de dominio.
