<template>
    <div class="image-cropper">
        <input
            v-if="!file"
            :accept="cleanedMimes"
            :capture="capture"
            class="image-cropper-img-input"
            ref="input"
            type="file"
            @change="onFileInputChange"
        />

        <b-modal
            :title="title"
            v-model="isShowModal"
            :ok-title="labels.submit"
            :cancel-title="labels.cancel"
            @hidden="cancel"
            @ok="submit"
        >
            <div class="image-cropper-modal-container">
                <img
                    ref="img"
                    :src="imageDataUrl"
                    alt
                    @load.stop="createCropper"
                    @error="onImgElementError"
                />
            </div>
        </b-modal>
    </div>
</template>

<script>
import 'cropperjs/dist/cropper.css';
import Cropper from 'cropperjs';
import mime from 'mime/lite';

export default {
    name: 'ImageCropper',

    emits: [
        'update:modelValue',
        'submit',
        'error',
        'cancel',
        'changed',
        'read-image-blob',
        'read-image-base64',
        'uploading',
        'completed',
        'uploaded',
    ],

    // 'modelValue'/'update:modelValue' is Vue3's native v-model convention; this `model`
    // option makes Vue2 map v-model to the SAME prop/event pair, so v-model works
    // identically cross-version without a separate Vue2-only 'value'/'input' pair.
    model: {
        prop: 'modelValue',
        event: 'update:modelValue'
    },

    props: {
        modelValue: {
            type: Boolean,
            default: false,
        },
        file: {
            // `File` is a browser global, absent under SSR (and on Node < 18) — referencing
            // it bare at prop-definition time throws a ReferenceError at module-eval time.
            type: typeof File !== 'undefined' ? File : Object,
        },
        uploadHandler: {
            type: Function,
        },
        uploadUrl: {
            type: String,
        },
        // HTTP client used for the built-in uploadUrl upload path (any object with a
        // `.post(url, formData)` method returning a Promise — e.g. an axios instance).
        // Falls back to a global `this.$http` (a common host-app convention) only if this
        // prop isn't passed; if neither is available, upload throws a clear error instead
        // of silently failing on `this.$http.post is not a function`.
        httpClient: {
            type: [Function, Object],
            default: null,
        },
        requestOptions: {
            type: Object,
            default() {
                return {};
            }
        },
        uploadFileName: {
            type: [String, Function],
        },
        uploadFormData: {
            type: Object,
            default() {
                return {};
            }
        },
        cropperOptions: {
            type: Object,
            default() {
                return {
                    aspectRatio: 1,
                    autoCropArea: 1,
                    viewMode: 1,
                    movable: false,
                    zoomable: false,
                }
            },
        },
        outputOptions: {
            type: Object,
        },
        outputMime: {
            type: String,
            default: null,
        },
        outputQuality: {
            type: Number,
            default: 0.9,
        },
        mimes: {
            type: String,
            default: 'image/png, image/gif, image/jpeg, image/bmp, image/x-icon',
        },
        capture: {
            type: String,
        },
        // Plain-string defaults — this component makes no assumption that a host has
        // vue-i18n (or any `$t`) installed. Pass translated strings via these props
        // if the host needs localization.
        title: {
            type: String,
            default: 'Crop Image',
        },
        labels: {
            type: Object,
            default() {
                return {
                    submit: 'Submit',
                    cancel: 'Cancel',
                }
            },
        },
        uploadFailMessage: {
            type: String,
            default: 'Upload failed',
        },
    },

    data() {
        return {
            isShowModal: false,
            isFileSelected: false,
            isUploaded: false,

            cropper: undefined,
            imageDataUrl: undefined,
            fileName: undefined,
            mimeType: undefined,
        }
    },

    computed: {
        cleanedMimes() {
            if (!this.mimes) {
                throw new Error('image-cropper: mimes prop cannot be empty');
            }

            return this.mimes.trim().toLowerCase();
        },
    },

    watch: {
        modelValue(value) {
            if (!value) {
                return;
            }

            this.isShowModal = false;
            this.imageDataUrl = undefined;
            this.isFileSelected = false;

            if (this.file) {
                this.onFileChange(this.file);
            } else {
                this.pickImage();
            }
        },
    },

    /*
    mounted() {
        this.$emit('input', false);
    },
    */

    methods: {
        submit() {
            this.$emit('submit');

            if (this.uploadUrl) {
                this.uploadImage();
            } else if (this.uploadHandler) {
                this.uploadHandler(this.cropper);
                this.destroy();
            } else {
                this.readImage();
                this.destroy();
            }
        },

        cancel() {
            this.$emit('cancel');
            this.destroy();
        },

        createCropper() {
            this.cropper = new Cropper(this.$refs.img, this.cropperOptions);
        },

        destroy() {
            if (this.cropper) {
                this.cropper.destroy();
            }

            if (this.$refs.input) {
                this.$refs.input.value = '';
            }
        },

        /**
         *
         * @param type
         * @param message
         * @param context
         */
        setError(type, message, context) {
            this.$emit('error', {
                type,
                message,
                context,
            });

            this.destroy();
        },

        /**
         *
         */
        pickImage() {
            if (!this.$refs.input) {
                return;
            }

            let focusEvent = () => {
                window.removeEventListener('focus', focusEvent);

                setTimeout(() => {
                    if (!this.isFileSelected) {
                        this.cancel();
                    }
                }, 500);
            };

            window.addEventListener('focus', focusEvent);

            this.$refs.input.click();
        },

        onImgElementError() {
            this.setError('load', 'File loading failed');
        },

        /**
         *
         * @param event
         */
        onFileInputChange(event) {
            if (!event.target.files || !event.target.files[0]) {
                return;
            }

            this.onFileChange(event.target.files[0])
        },

        /**
         * @param file
         */
        onFileChange(file) {
            if (this.cleanedMimes === 'image/*') {
                if (file.type.split('/')[0] !== 'image') {
                    this.setError('user', 'File type not correct');
                    return;
                }
            } else if (this.cleanedMimes) {
                const correctType = this.cleanedMimes
                    .split(', ')
                    .find((mime) => (mime === file.type));

                if (!correctType) {
                    this.setError('user', 'File type not correct');
                    return;
                }
            }

            this.isFileSelected = true;
            this.fileName = file.name || 'unknown';
            this.mimeType = file.type;

            const reader = new FileReader()
            reader.onload = (e) => {
                this.imageDataUrl = e.target.result;
                this.isShowModal = true;
            }
            reader.readAsDataURL(file);

            this.$emit('changed', file, reader);
        },

        /**
         * @param blob
         * @returns {String|string|*}
         */
        getFilename(blob) {
            const extension = mime.getExtension(blob.type);

            // Default logic
            if (!this.uploadFileName) {
                let actualFilename = this.fileName;

                const filenameParts = this.fileName.split('.');
                if (filenameParts.length > 1) {
                    actualFilename = filenameParts.slice(0, -1).join('.');
                }

                return `${actualFilename}.${extension}`;
            }
            // User provided filename
            else if (typeof this.uploadFileName === 'string') {
                return this.uploadFileName;
            }
            else if (typeof this.uploadFileName === 'function') {
                return this.uploadFileName({
                    filename: this.fileName,
                    mime: blob.type,
                    extension,
                });
            }

            return `unknown.${extension}`;
        },

        /**
         * @param callback
         */
        readImage(callback) {
            const canvas = this.cropper
                .getCroppedCanvas(this.outputOptions);

            let base64 = canvas.toDataURL(
                (this.outputMime || this.mimeType),
                this.outputQuality
            );

            this.$emit('read-image-base64', base64);

            canvas.toBlob((blob) => {
                this.$emit('read-image-blob', blob);

                if (typeof callback === 'function') {
                    callback(blob);
                }
            },
            this.outputMime || this.mimeType,
            this.outputQuality);
        },

        /**
         *
         */
        uploadImage() {
            this.readImage((blob) => {
                this.isUploaded = true;

                // Construct form data
                const form = new FormData();
                form.append('file[]', blob, this.getFilename(blob));
                for (const key in this.uploadFormData) {
                    form.append(key, this.uploadFormData[key]);
                }

                this.$emit('uploading', form);

                const http = this.httpClient || this.$http;

                if (!http || typeof http.post !== 'function') {
                    this.setError(
                        'config',
                        'No HTTP client available — pass an `httpClient` prop (object with a .post(url, data) method) or install a global `$http`.'
                    );

                    return;
                }

                // Uploading file
                return http
                    .post(this.uploadUrl, form)
                    .then((response) => {
                        this.$emit('completed', response);

                        if (response.status === 200) {
                            this.$emit('uploaded', response);
                        } else {
                            this.$emit('error', {
                                type: 'upload',
                                message: this.uploadFailMessage,
                                context: {
                                    form,
                                    response,
                                },
                            });
                        }

                        this.isUploaded = false;
                        this.destroy();
                    })
                    .catch(() => {

                    })
                    .then((response) => {
                        this.isUploaded = false;
                        this.destroy();
                    });
            });
        },
    },
}
</script>

<style lang="scss">
.image-cropper {
    .image-cropper-img-input {
        display: none;
    }
}

.image-cropper-modal-container {
    position: relative;
    max-width: 600px;
    height: 500px;

    img {
        max-width: 100%;
        height: 100%;
    }
}
</style>
