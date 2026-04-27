import { ChatClient } from '@/components/chat/ChatClient';

export const metadata = {
  title: 'Coach IA',
};

export default function ChatPage() {
  // Cancel layout's px-4 py-6, account for mobile nav (pb-20 = 5rem)
  return (
    <div className="-mx-4 -my-6 h-[calc(100dvh-5rem)] lg:h-screen overflow-hidden">
      <ChatClient />
    </div>
  );
}
