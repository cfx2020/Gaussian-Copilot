import * as path from 'path';
import * as vscode from 'vscode';
import { logError } from '../logging/diagnostics';

const localExtensionId = 'linsay.gaussian-copilot-local';

async function runLocalCommand(command: string, ...args: unknown[]): Promise<boolean> {
  if (vscode.env.uiKind === vscode.UIKind.Web) {
    void vscode.window.showWarningMessage('用本机程序打开需要桌面版 VS Code，请在桌面客户端连接服务器后使用。');
    return false;
  }

  try {
    return await vscode.commands.executeCommand<boolean>(command, ...args) === true;
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (message.includes(command) && /not found/i.test(message)) {
      void vscode.window.showWarningMessage(
        '请在本机安装并启用 Gaussian Copilot Local，才能调用本机的 GaussView、Avogadro 2 等程序。',
        '查看本机配套扩展',
      ).then((action) => {
        if (action) {
          void vscode.commands.executeCommand('workbench.extensions.search', `@id:${localExtensionId}`).then(
            undefined,
            (error: unknown) => logError(`Show local companion extension failed: ${String(error)}`),
          );
        }
      });
    } else {
      logError(`Open with local application failed: ${message}`);
      void vscode.window.showErrorMessage(`本机程序打开失败：${message}`);
    }
    return false;
  }
}

export async function openExternal(uri?: vscode.Uri, chooseApplication = false): Promise<boolean> {
  const target = uri ?? vscode.window.activeTextEditor?.document.uri;
  if (!target || !/\.(log|out|xyz)$/i.test(path.posix.basename(target.path))) {
    void vscode.window.showWarningMessage('请选择一个 .log、.out 或 .xyz 文件。');
    return false;
  }

  // Keep the URI object so VS Code can translate file locations across extension hosts.
  return runLocalCommand('gaussianCopilot.local.openExternal', target, chooseApplication);
}

export function configureExternalApplications(): Promise<boolean> {
  return runLocalCommand('gaussianCopilot.local.configure');
}
