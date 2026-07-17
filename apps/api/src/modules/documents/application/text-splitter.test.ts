import { describe, it, expect } from 'vitest';
import { TextSplitter } from './text-splitter';

describe('TextSplitter', () => {
  it('should split short text into a single chunk', () => {
    const text = 'Hello world, this is a short test.';
    const chunks = TextSplitter.split(text, 100, 10);
    expect(chunks).toEqual([text]);
  });

  it('should split long text into multiple chunks with overlap', () => {
    const text = 'This is a long sentence that we will split into chunks. Each chunk has overlap.';
    const chunks = TextSplitter.split(text, 30, 10);
    expect(chunks.length).toBeGreaterThan(1);
    
    chunks.forEach(chunk => {
      expect(chunk.length).toBeLessThanOrEqual(35);
    });
  });
});
