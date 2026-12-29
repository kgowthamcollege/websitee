import React from "react";
import PrivacyNote from "../components/PrivacyNote";
import { UPLOAD_PRODUCT_OPTIONS } from "../data/constants";
import { CheckIcon, CloseIcon, ImageIcon, SendIcon } from "../components/Icons";

export default function UploadPage({
  fileInputRef,
  photos,
  onFiles,
  onRemovePhoto,
  form,
  onFormChange,
  uploadDone,
  uploadStatus,
  uploadFallbackUrl,
  uploadBusy,
  photoUploadEnabled,
  onConfirm,
  onReset,
}) {
  return (
    <section id="section-upload" className="as-section" style={{ background: "var(--as-cream-2)" }}>
      <div className="as-wrap">
        <div className="as-section-head">
          <div className="as-eyebrow">Upload your photos</div>
          <h2>Send Us Your Favourite Moments</h2>
          <p>
            {photoUploadEnabled
              ? "Upload your photos and order details. They come straight to our studio — nothing else to send."
              : "Upload your photos and order details. Your device will share them with WhatsApp when photo sharing is supported."}
          </p>
        </div>

        {!uploadDone ? (
          <div>
            <div
              className="as-upload-zone"
              role="button"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  fileInputRef.current?.click();
                }
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                onFiles(Array.from(e.dataTransfer.files).filter((file) => /^image\/(jpeg|png|webp)$/.test(file.type)));
              }}
            >
              <span className="as-upload-zone-icon"><ImageIcon size={28} strokeWidth={1.5} /></span>
              <p><strong>Click to choose photos</strong> or drag and drop them here</p>
              <div className="as-sub">JPG, PNG, WEBP — up to 10 photos, 10 MB each</div>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              style={{ display: "none" }}
              onChange={(e) => {
                onFiles(e.target.files);
                e.target.value = "";
              }}
            />

            {photos.length > 0 && (
              <div className="as-upload-preview-grid">
                {photos.map((p, i) => (
                  <div key={i} className="as-upload-thumb">
                    <img src={p.url} alt="" />
                    <button onClick={() => onRemovePhoto(i)} aria-label="Remove photo"><CloseIcon size={12} strokeWidth={2.4} /></button>
                  </div>
                ))}
              </div>
            )}
            {photos.length > 0 && (
              <div className="as-upload-count">
                {photos.length} photo{photos.length === 1 ? "" : "s"} selected
              </div>
            )}

            <div className="as-upload-form-row">
              <input
                type="text"
                placeholder="Your full name"
                value={form.name}
                onChange={(e) => onFormChange({ ...form, name: e.target.value })}
              />
              <input
                type="tel"
                placeholder="Phone / WhatsApp number"
                value={form.phone}
                onChange={(e) => onFormChange({ ...form, phone: e.target.value })}
              />
            </div>
            <div className="as-upload-form-row">
              <select value={form.product} onChange={(e) => onFormChange({ ...form, product: e.target.value })}>
                <option value="">Select a product</option>
                {UPLOAD_PRODUCT_OPTIONS.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Occasion — birthday, anniversary, etc."
                value={form.occasion}
                onChange={(e) => onFormChange({ ...form, occasion: e.target.value })}
              />
            </div>
            <div className="as-upload-form-row full">
              <textarea
                placeholder="Any special instructions — frame size, text on mug, quantity, etc. (optional)"
                value={form.notes}
                onChange={(e) => onFormChange({ ...form, notes: e.target.value })}
              />
            </div>

            <button className="as-upload-confirm-btn" onClick={onConfirm} disabled={uploadBusy}>
              <SendIcon size={17} /> {uploadBusy ? "Uploading photos…" : photoUploadEnabled ? "Confirm & send" : "Confirm & send to WhatsApp"}
            </button>
            <div className="as-upload-note">
              {photoUploadEnabled
                ? "Your photos and order details are sent directly to Amman Studios. We'll contact you on the phone number you enter."
                : "Choose WhatsApp and the Amman Studios chat in your share sheet. If your browser opens a text-only WhatsApp link, attach the selected photos in that chat before sending."}
            </div>
            <PrivacyNote>Send only photos you have permission to use.</PrivacyNote>
            {uploadStatus && (
              <div className="as-upload-status" role="status">
                {uploadStatus}
                {uploadFallbackUrl && (
                  <a href={uploadFallbackUrl} target="_blank" rel="noreferrer">Open WhatsApp order</a>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="as-upload-success">
            <div className="as-check-circle"><CheckIcon size={30} strokeWidth={2.4} /></div>
            <h3>{photoUploadEnabled ? "Order Received" : "Ready to Send"}</h3>
            {photoUploadEnabled ? (
              <p>
                Your photos and order details have reached Amman Studios. We'll contact you shortly to confirm.
              </p>
            ) : (
              <p>
                Your device opened the share target with your order details and photos. If you selected WhatsApp, confirm the Amman Studios chat and tap Send.
              </p>
            )}
            <button className="as-btn-primary" style={{ marginTop: 20 }} onClick={onReset}>
              Upload Another Order
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

