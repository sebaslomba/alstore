# Graph Report - alstore  (2026-12-17)

## Corpus Check
- 8 files · ~5,169 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 31 nodes · 44 edges · 9 communities (4 shown, 5 thin omitted)
- Extraction: 100% EXTRACTED · 0% INFERRED · 0% AMBIGUOUS
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `0ca93b3f`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- abrirFicha
- AL Store, web catálogo
- pintarPedido
- pintarGrilla
- CLAUDE.md
- .claude/CLAUDE.md

## God Nodes (most connected - your core abstractions)
1. `pintarPedido()` - 7 edges
2. `pintarGrilla()` - 6 edges
3. `abrirFicha()` - 6 edges
4. `esc()` - 5 edges
5. `gs()` - 4 edges
6. `aplicaMayorista()` - 4 edges
7. `AL Store, web catálogo` - 4 edges
8. `dibujo()` - 3 edges
9. `porId()` - 3 edges
10. `opciones()` - 3 edges

## Surprising Connections (you probably didn't know these)
- `pintarGrilla()` --calls--> `dibujo()`  [EXTRACTED]
  js/app.js → js/app.js  _Bridges community 1 → community 4_
- `pintarPedido()` --calls--> `gs()`  [EXTRACTED]
  js/app.js → js/app.js  _Bridges community 4 → community 3_
- `pintarPedido()` --calls--> `esc()`  [EXTRACTED]
  js/app.js → js/app.js  _Bridges community 1 → community 3_

## Import Cycles
- None detected.

## Communities (9 total, 5 thin omitted)

### Community 1 - "abrirFicha"
Cohesion: 0.50
Nodes (5): abrirFicha(), dibujo(), esc(), opciones(), porId()

### Community 2 - "AL Store, web catálogo"
Cohesion: 0.40
Nodes (4): AL Store, web catálogo, Dónde cambiar cada cosa, Pendiente, Qué hace

### Community 3 - "pintarPedido"
Cohesion: 0.83
Nodes (4): aplicaMayorista(), pintarPedido(), precioPedido(), unidades()

### Community 4 - "pintarGrilla"
Cohesion: 0.50
Nodes (4): gs(), normal(), pintarGrilla(), precio()

## Knowledge Gaps
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `pintarPedido()` connect `pintarPedido` to `app.js`, `abrirFicha`, `pintarGrilla`?**
  _High betweenness centrality (0.013) - this node is a cross-community bridge._
- **Why does `pintarGrilla()` connect `pintarGrilla` to `app.js`, `abrirFicha`?**
  _High betweenness centrality (0.010) - this node is a cross-community bridge._