export interface ConversationResponse {
  messages: Message[];
  pagination: {
    totalPages: number;
    currentPage: number;
    totalItems: number;
  };
}

type Contact = {
  id: number;
  username: string;
};

export interface Message {
  id: number;
  text: string;
  sender: Contact;
  receiver: Contact;
  createdAt: string;
}

export interface Dialog {
  id?: number;
  contact: Contact;
  lastMessage: Message;
}
