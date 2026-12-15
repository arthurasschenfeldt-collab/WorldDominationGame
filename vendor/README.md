# /vendor – Platz für Offline-Bibliotheken (später, Meilenstein 7)

Aktuell wird Three.js über die Import-Map in `index.html` von `cdn.jsdelivr.net`
geladen (fest gepinnte Version **0.170.0**).

Für die Offline-PWA (Meilenstein 7) werden die Dateien hier abgelegt:

```
vendor/three/build/three.module.js
vendor/three/examples/jsm/...   (nur die benötigten Addons, z. B. geometries/RoundedBoxGeometry.js)
```

Danach müssen nur die zwei Einträge der Import-Map in `index.html` umgestellt werden:

```json
"three": "./vendor/three/build/three.module.js",
"three/addons/": "./vendor/three/examples/jsm/"
```

Der restliche Code importiert immer nur `three` bzw. `three/addons/...` und muss
deshalb nicht geändert werden.
