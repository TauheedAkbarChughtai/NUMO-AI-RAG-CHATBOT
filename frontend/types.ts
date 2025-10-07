
export enum MessageAuthor {
  USER = 'user',
  AI = 'ai',
}

export interface RetrievedChunk {
  source: string;
  content: string;
}

export interface Message {
  id: string;
  author: MessageAuthor;
  text: string;
  image?: string; // base64 encoded image
  retrievedChunks?: RetrievedChunk[];
}
