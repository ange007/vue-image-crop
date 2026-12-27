# vue-image-crop

Framework-light image cropper + uploader modal for **Vue 2.6+ / Vue 3** (built on [cropperjs](https://github.com/fengyuanchen/cropperjs)).

Renders a file input + a crop modal; emits the cropped result as base64/blob or uploads it to a URL.

## Install

```bash
npm install vue-image-crop cropperjs
```

`vue` is a peer dependency. The modal chrome is a bare `<b-modal>` tag resolved against
whatever the host has globally registered — install **one** of `bootstrap-vue` (Vue 2) or
`bootstrap-vue-next` (Vue 3) as well (both are optional peers; the component has no
native/framework-agnostic fallback for the modal yet).

## Usage

```js
import { ImageCropper } from 'vue-image-crop';
import 'vue-image-crop/style.css';
```

```vue
<image-cropper
  v-model="showCropper"
  :file="file"
  :upload-url="'/api/attachments'"
  :http-client="axiosInstance"
  @read-image-base64="onBase64"
  @uploaded="onUploaded"
/>
```

### Key props
- `file` — the `File` to crop (or use the built-in file input).
- `uploadUrl` — endpoint to POST the cropped blob to (optional).
- `uploadHandler` — custom async upload function (overrides `uploadUrl`).
- `httpClient` — object with a `.post(url, formData)` method (e.g. an axios instance),
  used for the built-in `uploadUrl` path. Falls back to a global `this.$http` if not
  passed; throws a clear `error` event if neither is available (rather than crashing).
- `title` — modal title (plain string, default `'Crop Image'`).
- `labels` — `{ submit, cancel }` button labels (plain strings, default English).
- `uploadFailMessage` — error message on a non-200 upload response.
- `cropperOptions`, `outputMime`, `outputQuality`, `mimes`, `capture`.

### Events
`update:modelValue` (v-model), `submit`, `cancel`, `changed`, `read-image-base64`,
`read-image-blob`, `uploading`, `completed`, `uploaded`, `error`.

## Notes
- Plain Options-API SFC (no `vue-demi` needed) — works under both Vue 2.6+/3 without a
  version-detection layer, since it only uses cross-version-stable Options API surface
  (`props`/`data`/`computed`/`methods`/`watch`/`emits`/`model`).
- No hardcoded `$http`/`$t` — pass `httpClient`/`title`/`labels`/`uploadFailMessage` as props
  if you need localization or a specific HTTP client.

## License
MIT
