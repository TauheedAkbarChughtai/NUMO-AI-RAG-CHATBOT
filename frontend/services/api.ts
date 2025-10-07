import { Message, MessageAuthor, RetrievedChunk } from '../types';

const API_URL = '';

export interface QueryResponse {
  answer: string;
  sources: {
    content: string;
    source: string;
    page: number | string; // Updated to allow 'N/A' for images
  }[];
}

export interface UploadResponse {
  message: string;
  chunks_added: number;
}

export const api = {
  /**
   * Send a query to the backend
   * @param query The user's query text
   * @returns Promise with the AI response
   */
  async sendQuery(query: string, image?: string | null): Promise<QueryResponse> {
    try {
      const response = await fetch(`${API_URL}/api/query`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        // The backend no longer uses the image in this payload, but sending it doesn't hurt.
        // The image context is now handled through separate uploads.
        body: JSON.stringify({ query, image }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to get response from server');
      }

      return await response.json();
    } catch (error) {
      console.error('Error sending query:', error);
      throw error;
    }
  },

  /**
   * Upload a PDF file to the backend
   * @param file The PDF file to upload
   * @returns Promise with the upload response
   */
  async uploadPDF(file: File): Promise<UploadResponse> {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${API_URL}/api/upload`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to upload file');
      }

      return await response.json();
    } catch (error) {
      console.error('Error uploading file:', error);
      throw error;
    }
  },

  // --- NEW FUNCTION ADDED HERE ---
  /**
   * Upload an image file to the backend for RAG processing
   * @param file The image file to upload
   * @returns Promise with the upload response
   */
  async uploadImage(file: File): Promise<UploadResponse> {
    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${API_URL}/api/upload_image`, {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to upload image');
      }

      return await response.json();
    } catch (error) {
      console.error('Error uploading image:', error);
      throw error;
    }
  },
  // --- END OF NEW FUNCTION ---

  /**
   * Convert API response to a Message object
   * @param response The API response
   * @returns A Message object for the AI response
   */
  formatResponseAsMessage(response: QueryResponse): Message {
    const retrievedChunks: RetrievedChunk[] = response.sources.map(source => ({
      source: `Source: ${source.source}` + (typeof source.page === 'number' ? ` (Page ${source.page})` : ''),
      content: source.content
    }));

    return {
      id: `ai-response-${Date.now()}`, // Added prefix for more uniqueness
      author: MessageAuthor.AI,
      text: response.answer,
      retrievedChunks
    };
  }
};