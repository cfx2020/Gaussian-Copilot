import { spawn } from 'child_process';
import { constants } from 'fs';
import * as fs from 'fs/promises';
import * as path from 'path';

export function buildLaunchCommand(
  application: string,
  filePath: string,
  args: readonly string[] = [],
  platform: NodeJS.Platform = process.platform,
): { command: string; args: string[] } {
  if (platform === 'win32' && /\.(bat|cmd)$/i.test(application)) {
    throw new Error('请选择 .exe 程序；不支持需要 shell 的 .bat/.cmd 文件。');
  }

  const hasPlaceholder = args.some((arg) => arg.includes('{file}'));
  const resolved = args.map((arg) => arg.split('{file}').join(filePath));
  if (platform === 'darwin' && /\.app$/i.test(application)) {
    return {
      command: '/usr/bin/open',
      args: ['-a', application, filePath, ...(resolved.length ? ['--args', ...resolved] : [])],
    };
  }

  return { command: application, args: hasPlaceholder ? resolved : [...resolved, filePath] };
}

export async function validateApplication(application: string): Promise<void> {
  if (!path.isAbsolute(application)) {
    throw new Error('程序路径必须是本机绝对路径，请重新选择本机程序。');
  }
  if (process.platform === 'win32' && /\.(bat|cmd)$/i.test(application)) {
    throw new Error('请选择 .exe 程序；不支持需要 shell 的 .bat/.cmd 文件。');
  }
  const stat = await fs.stat(application);
  if (process.platform === 'darwin' && stat.isDirectory() && /\.app$/i.test(application)) {
    return;
  }
  if (!stat.isFile()) {
    throw new Error('请选择本机可执行文件或 macOS .app 应用。');
  }
  await fs.access(application, process.platform === 'win32' ? constants.F_OK : constants.X_OK);
}

export async function launchApplication(
  application: string,
  filePath: string,
  args: readonly string[] = [],
): Promise<void> {
  await validateApplication(application);
  const invocation = buildLaunchCommand(application, filePath, args);
  await new Promise<void>((resolve, reject) => {
    const child = spawn(invocation.command, invocation.args, {
      detached: true,
      stdio: 'ignore',
      shell: false,
      windowsHide: true,
    });
    let timer: NodeJS.Timeout | undefined;
    const cleanup = () => {
      if (timer) clearTimeout(timer);
      child.removeListener('error', onError);
      child.removeListener('exit', onExit);
    };
    const onError = (error: Error) => {
      cleanup();
      reject(error);
    };
    const onSuccess = () => {
      cleanup();
      child.unref();
      resolve();
    };
    const onExit = (code: number | null, signal: NodeJS.Signals | null) => {
      if (code === 0) {
        onSuccess();
      } else {
        onError(new Error(`外部程序启动后退出（${signal ? `信号 ${signal}` : `退出码 ${code}`}）。`));
      }
    };
    child.once('error', onError);
    child.once('exit', onExit);
    child.once('spawn', () => {
      timer = setTimeout(onSuccess, 650);
    });
  });
}
