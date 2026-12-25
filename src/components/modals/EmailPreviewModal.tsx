import React from "react";
import { Mail, X, CheckCircle2, Building2, Package, ShieldCheck } from "lucide-react";
import { Quote } from "../../types/design";
import { getFacilityById } from "../../facilities/facilityData";

interface EmailPreviewModalProps {
  isOpen: boolean;
  emailData: any | null;
  quote?: Quote | null;
  onClose: () => void;
}

export const EmailPreviewModal: React.FC<EmailPreviewModalProps> = ({
  isOpen,
  emailData,
  quote,
  onClose,
}) => {
  if (!isOpen) return null;

  const facility = quote ? getFacilityById(quote.selectedFacilityId) : null;

  const toAddress = emailData?.to || quote?.customer.email || "client@culinary-group.com";
  const subject = emailData?.subject || `[CONFIRMED] Manufacturing Order ${quote?.id || "QUO-9912"} Received`;
  const timestamp = new Date().toLocaleString();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div
        id="email-notification-preview-modal"
        className="bg-[#141414] border border-[#333333] w-full max-w-2xl rounded-lg shadow-2xl flex flex-col overflow-hidden text-[#F5F5F5]"
      >
        {/* Header */}
        <div className="p-4 border-b border-[#333333] flex items-center justify-between bg-[#141414]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-[#FF4D00] flex items-center justify-center text-[#0F0F0F] shadow-md">
              <Mail className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold font-mono uppercase text-[#F5F5F5] text-sm">Dispatched Email Notification Receipt</h3>
              <p className="text-[11px] text-[#A0A0A0] font-mono">Automated transactional email dispatch</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded bg-[#1C1C1C] hover:bg-[#282828] text-[#A0A0A0] hover:text-[#F5F5F5] transition-colors border border-[#333333]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Email Metadata Envelope */}
        <div className="p-4 bg-[#0F0F0F] border-b border-[#262626] text-xs font-mono space-y-1.5">
          <div className="flex">
            <span className="text-[#737373] w-16">FROM:</span>
            <span className="text-[#FF4D00] font-bold">orders@spoongenerator.com (Spoon Generator Manufacturing)</span>
          </div>
          <div className="flex">
            <span className="text-[#737373] w-16">TO:</span>
            <span className="text-[#F5F5F5]">{toAddress}</span>
          </div>
          <div className="flex">
            <span className="text-[#737373] w-16">CC:</span>
            <span className="text-[#A0A0A0]">contacto@safker.com.mx (SAFKER Soluciones Dispatch)</span>
          </div>
          <div className="flex">
            <span className="text-[#737373] w-16">SUBJECT:</span>
            <span className="text-[#F5F5F5] font-bold">{subject}</span>
          </div>
          <div className="flex">
            <span className="text-[#737373] w-16">TIME:</span>
            <span className="text-[#A0A0A0]">{timestamp}</span>
          </div>
        </div>

        {/* Email Body Content */}
        <div className="p-6 bg-[#141414] overflow-y-auto space-y-4 text-xs leading-relaxed text-[#A0A0A0] font-mono custom-scrollbar">
          <p>
            Dear <strong className="text-[#F5F5F5] uppercase">{quote?.customer.fullName || "Customer"}</strong>,
          </p>
          <p>
            Thank you for ordering with <strong className="text-[#F5F5F5]">Spoon Generator</strong>. We have received your custom parametric utensil design specification (ID: <span className="font-mono text-[#FF4D00] font-bold">{quote?.designId || "SPN-2026-1042"}</span>) and initialized production routing.
          </p>

          <div className="p-3.5 bg-[#0F0F0F] rounded border border-[#262626] space-y-1.5 font-mono">
            <div className="font-bold text-[#FF4D00] mb-1 border-b border-[#262626] pb-1 uppercase tracking-wider">
              PRODUCTION SPECIFICATIONS:
            </div>
            <div>• Quantity: {quote?.pricing?.quantity || 10} Units</div>
            <div>• Service Tier: {quote?.pricing?.serviceLevel || "SMALL SERIES"}</div>
            <div>• Machining Facility: {facility ? `${facility.name} (${facility.city}, ${facility.country})` : "SAFKER Soluciones (Coacalco, Mexico)"}</div>
            <div>• Estimated Machining Lead Time: ~7-10 Business Days</div>
            <div>• Total Investment: ${quote?.pricing?.total != null ? quote.pricing.total.toFixed(2) : "420.00"} USD</div>
          </div>

          <div className="p-3 bg-[#0F0F0F] rounded border border-[#262626] text-[11px] space-y-1">
            <div className="text-[#A0A0A0] font-bold uppercase tracking-wide">ATTACHED DIGITAL ASSETS:</div>
            <div className="text-[#737373] font-mono flex items-center gap-1.5">
              <Package className="w-3 h-3 text-[#FF4D00]" />
              <span>{quote?.designId || "SPN-2026-1042"}_manufacturing_package.zip (SVG, DXF, JSON)</span>
            </div>
          </div>

          <p className="text-[#737373] pt-2 border-t border-[#262626]">
            Our CNC toolpath engineers and artisan master carvers are preparing the kiln-dried hardwood blanks. You will receive real-time stage tracking as your batch clears carving and organic oil finishing.
          </p>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-[#333333] bg-[#0F0F0F] flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-[#FF4D00] hover:bg-[#FF6622] text-[#0F0F0F] font-bold rounded text-xs font-mono uppercase tracking-wider shadow"
          >
            Close Preview
          </button>
        </div>
      </div>
    </div>
  );
};
