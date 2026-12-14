import React, { useMemo } from 'react';
import { marked } from 'marked';

marked.setOptions({ gfm: true, breaks: false });

export default function Markdown({ text, className = 'prose' }) {
  const html = useMemo(() => marked.parse(String(text || '')), [text]);
  return <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}
