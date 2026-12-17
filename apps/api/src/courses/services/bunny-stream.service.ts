import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomUUID } from 'crypto';

export interface BunnyUploadInitResult {
  bunnyVideoId: string;
  bunnyLibraryId: string;
  uploadEndpoint: string;
  expirationTime: number;
  tusSignature: string;
}

export interface SignedPlaybackResult {
  playbackUrl: string;
  expiresAt: number;
}

@Injectable()
export class BunnyStreamService {
  private readonly apiKey: string;
  private readonly libraryId: string;
  private readonly cdnHost: string;
  private readonly tokenAuthKey: string;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = this.configService.get<string>('BUNNY_STREAM_API_KEY', '');
    this.libraryId = this.configService.get<string>('BUNNY_STREAM_LIBRARY_ID', 'default-library');
    this.cdnHost = this.configService.get<string>('BUNNY_STREAM_CDN_HOST', 'vz-demo.b-cdn.net');
    this.tokenAuthKey = this.configService.get<string>(
      'BUNNY_TOKEN_AUTH_KEY',
      'dev-bunny-token-signing-key',
    );
  }

  /**
   * Provisions a video slot in Bunny Stream (when API key is configured) and returns
   * a time-limited TUS upload signature without ever exposing BUNNY_STREAM_API_KEY.
   */
  async createVideoUploadSlot(title: string): Promise<BunnyUploadInitResult> {
    let bunnyVideoId = `vid-${randomUUID()}`;

    if (this.apiKey && this.libraryId !== 'default-library') {
      const response = await fetch(
        `https://video.bunnycdn.com/library/${this.libraryId}/videos`,
        {
          method: 'POST',
          headers: {
            AccessKey: this.apiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ title }),
        },
      );
      if (response.ok) {
        const data = (await response.json()) as { guid?: string };
        if (data.guid) {
          bunnyVideoId = data.guid;
        }
      }
    }

    const expirationTime = Math.floor(Date.now() / 1000) + 3600; // 1 hour upload window
    const tusSignature = createHash('sha256')
      .update(`${this.libraryId}${this.apiKey}${expirationTime}${bunnyVideoId}`)
      .digest('hex');

    return {
      bunnyVideoId,
      bunnyLibraryId: this.libraryId,
      uploadEndpoint: 'https://video.bunnycdn.com/tusupload',
      expirationTime,
      tusSignature,
    };
  }

  /**
   * Generates a short-lived signed Bunny Stream HLS playback URL.
   * Formula: SHA256(tokenAuthKey + path + expires) -> base64url
   */
  signPlaybackUrl(bunnyVideoId: string, ttlSeconds = 7200): SignedPlaybackResult {
    const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
    const path = `/${bunnyVideoId}/playlist.m3u8`;

    const rawHash = createHash('sha256')
      .update(`${this.tokenAuthKey}${path}${expiresAt}`)
      .digest('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    return {
      playbackUrl: `https://${this.cdnHost}${path}?token=${rawHash}&expires=${expiresAt}`,
      expiresAt,
    };
  }
}

