export interface ConversationResponse {
  messages: Message[];
  pagination: {
    totalPages: number;
    currentPage: number;
    totalItems: number;
  };
}

export interface Message {
  id: number;
  text: string;
  sender: {
    id: number;
    username: string;
  };
  receiver: {
    id: number;
    username: string;
  };
  createdAt: string;
}

export interface Dialog {
  id: number;
  lastMessage: string;
  sender: {
    id: number;
    username: string;
  };
  receiver: {
    id: number;
    username: string;
  };
  createdAt: string;
}
