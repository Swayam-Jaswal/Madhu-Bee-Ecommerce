import { WhatsAppIcon } from '@/components/brand/icons';
import { useSettings } from '@/hooks/useSettings';
import { whatsappUrl } from '@/lib/format';

// Floating chat button, only when Settings has a WhatsApp number.
export function WhatsAppButton() {
  const { data } = useSettings();
  const number = data?.social?.whatsapp;
  if (!number) return null;
  return (
    <a
      href={whatsappUrl(number)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="store-chat fixed right-4 bottom-4 z-20 flex size-[52px] items-center justify-center rounded-full bg-whatsapp text-white shadow-float hover:text-white md:right-6 md:bottom-6 md:size-14"
    >
      <WhatsAppIcon size={26} strokeWidth={1.7} />
    </a>
  );
}
