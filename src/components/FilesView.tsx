import { useState } from 'react';
import { Check, Copy, Download, FileCode2 } from 'lucide-react';
import type { ProjectFile } from '../types';

interface FilesViewProps {
  files: ProjectFile[];
  loading: boolean;
  error: string | null;
}

export function FilesView({ files, loading, error }: FilesViewProps) {
  const [selectedName, setSelectedName] = useState<string>('ultron.py');
  const [copiedName, setCopiedName] = useState<string | null>(null);

  const activeFile = files.find((f) => f.name === selectedName) ?? files[0];

  const handleCopy = async (file: ProjectFile) => {
    try {
      await navigator.clipboard.writeText(file.content);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = file.content;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedName(file.name);
    setTimeout(() => setCopiedName((prev) => (prev === file.name ? null : prev)), 2000);
  };

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-6xl px-6 py-10">
        <div className="h-[520px] animate-pulse rounded-xl border border-[#1E222B] bg-[#0F1116]" />
      </div>
    );
  }

  if (error || files.length === 0) {
    return (
      <div className="mx-auto w-full max-w-6xl px-6 py-10">
        <div className="rounded-xl border border-[#1E222B] bg-[#0F1116] p-6 text-sm text-[#F87171]">
          {error || 'Файлы проекта не найдены.'}
        </div>
      </div>
    );
  }

  const lines = activeFile.content.split(/\r?\n/);

  return (
    <div className="flex min-h-[calc(100vh-56px)] flex-1 flex-col bg-[#0A0809]/76 backdrop-blur-md lg:min-h-screen">
      {/* Slim header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-[#0B0809]/60 px-4 py-3.5 sm:px-7">
        <div>
          <h1 className="text-sm font-semibold text-[#F6F2ED]">Файлы проекта</h1>
          <p className="font-mono text-xs text-[#C8BFB6]">
            C:\Users\user\MyUltron · {files.length} файлов · Python 3.13
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleCopy(activeFile)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-medium text-[#F6F2ED] transition-colors hover:bg-white/15"
          >
            {copiedName === activeFile.name ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#4ADE80]" aria-hidden="true" />
                <span>Скопировано</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Копировать</span>
              </>
            )}
          </button>

          <a
            href={`/api/download/${encodeURIComponent(activeFile.name)}`}
            download={activeFile.name}
            className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#DC2626] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#B91C1C]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Скачать {activeFile.name}</span>
          </a>
        </div>
      </div>

      {/* File tabs strip + seamless code canvas */}
      <div className="flex items-center gap-1 overflow-x-auto border-b border-white/10 bg-[#090708]/65 px-4 py-2 sm:px-7">
        {files.map((file) => {
          const isActive = file.name === activeFile.name;
          return (
            <button
              key={file.name}
              type="button"
              onClick={() => setSelectedName(file.name)}
              className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 font-mono text-xs transition-colors ${
                isActive
                  ? 'bg-[#DC2626]/25 text-white'
                  : 'text-[#C8BFB6] hover:bg-white/8 hover:text-white'
              }`}
            >
              <FileCode2
                className={`h-3.5 w-3.5 ${isActive ? 'text-[#FCA5A5]' : 'text-[#9F958C]'}`}
                aria-hidden="true"
              />
              <span>{file.name}</span>
              <span className="text-[11px] text-[#9F958C] tabular-nums">{file.lines}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-auto bg-[#080607]/60 px-4 py-5 font-mono text-xs leading-6 sm:px-7">
        <div className="mb-3 font-sans text-xs text-[#C8BFB6]">{activeFile.description}</div>
        <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, index) => (
              <tr key={index} className="hover:bg-white/5">
                <td className="w-12 select-none pr-4 text-right align-top text-[#8C837A] tabular-nums">
                  {index + 1}
                </td>
                <td className="whitespace-pre text-[#F6F2ED]">{line || ' '}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
