# hcg-resizable

A lightweight, zero-dependency JavaScript library that makes DOM elements resizable. Built on the Pointer Events API so mouse, touch, and pen share one code path. Eight edge and corner handles, min/max sizing, aspect-ratio locking, and containment are included.

- **GitHub:** [github.com/html-code-generator/hcg-resizable](https://github.com/html-code-generator/hcg-resizable)
- **npm:** [npmjs.com/package/hcg-resizable](https://www.npmjs.com/package/hcg-resizable)
- **Documentation & demo:** [html-code-generator.com/javascript/resizable-library](https://www.html-code-generator.com/javascript/resizable-library)

## Features

- Zero dependencies
- 8 edge and corner handles (`n`, `e`, `s`, `w`, `ne`, `se`, `sw`, `nw`)
- Min/max width and height, aspect-ratio lock, containment
- `data-hcg-*` attributes with `HcgResizable.init()`
- `option()` / `setOption()` at runtime; `contain()` on window resize
- `onStart` / `onResize` / `onEnd` callbacks
- Multiple elements per selector; instance guard on re-init

## Demo

See the live **documentation and interactive demo** on the website:

**[https://www.html-code-generator.com/javascript/resizable-library](https://www.html-code-generator.com/javascript/resizable-library)**

Open [`index.html`](index.html) in this repository for a local demo page.

## Installation

### Download

```html
<link rel="stylesheet" href="hcg-resizable.css">
<script src="hcg-resizable.js"></script>
```

### CDN

**jsDelivr (npm):**

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/hcg-resizable@1/hcg-resizable.css">
<script src="https://cdn.jsdelivr.net/npm/hcg-resizable@1/hcg-resizable.js"></script>
```

**unpkg:**

```html
<link rel="stylesheet" href="https://unpkg.com/hcg-resizable@1/hcg-resizable.css">
<script src="https://unpkg.com/hcg-resizable@1/hcg-resizable.js"></script>
```

Load CSS before JS. The global `HcgResizable` constructor is available immediately after the script loads.

### npm

```bash
npm install hcg-resizable
```

```js
import HcgResizable from "hcg-resizable";
import "hcg-resizable/hcg-resizable.css";
```

## Usage

### Basic

```js
var resize = HcgResizable("#box", {
  handles: ["n", "e", "s", "w", "ne", "se", "sw", "nw"],
  minWidth: 20,
  minHeight: 20,
  containment: "parent",
  aspectRatio: false,
  onEnd: function (event, size) {
    console.log(size.width, size.height);
  }
});
```

`HcgResizable(target, options)` accepts a CSS selector, an element, or a NodeList. It returns a single instance, or an array when the target matches multiple elements. The `new` keyword is optional.

### Data attributes

```html
<div
  data-hcg-resizable
  data-hcg-handles="se"
  data-hcg-containment="parent">
  Resize me
</div>
<script>
  HcgResizable.init();
</script>
```

| Attribute | Maps to |
| --- | --- |
| `data-hcg-resizable` | init target |
| `data-hcg-handles` | `handles` |
| `data-hcg-min-width` | `minWidth` |
| `data-hcg-min-height` | `minHeight` |
| `data-hcg-max-width` | `maxWidth` |
| `data-hcg-max-height` | `maxHeight` |
| `data-hcg-aspect-ratio` | `aspectRatio` |
| `data-hcg-containment` | `containment` |
| `data-hcg-disabled` | `disabled` |
| `data-hcg-size` | restored size (written on resize end) |

### Instance methods

```js
resize.option("minWidth");
resize.setOption("handles", ["se"]);
resize.setOption("aspectRatio", true);
resize.contain();
resize.setSize(240, 180);
resize.getSize();
resize.enable();
resize.disable();
resize.destroy();
```

Statics: `HcgResizable.init(root)`, `HcgResizable.destroyAll()`, `HcgResizable.version`.

## Documentation

Full API reference, live demos, React examples, options tables, and copy-paste snippets:

**[https://www.html-code-generator.com/javascript/resizable-library](https://www.html-code-generator.com/javascript/resizable-library)**

## License

MIT - see [LICENSE](LICENSE).
