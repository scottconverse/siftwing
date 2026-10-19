; One offline envelope around the existing verified Siftwing installer.
#ifndef PayloadDir
 #error PayloadDir must identify the verified portable kit
#endif
#ifndef ProductVersion
 #error ProductVersion is required
#endif
#ifndef OutputDir
 #error OutputDir is required
#endif
[Setup]
AppId=SiftwingLocal
AppName=Siftwing
AppVersion={#ProductVersion}
AppPublisher=Siftwing
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
CreateAppDir=no
Uninstallable=no
DisableDirPage=yes
DisableProgramGroupPage=yes
OutputDir={#OutputDir}
OutputBaseFilename=Siftwing-Setup-{#ProductVersion}
Compression=lzma2/fast
SolidCompression=no
CloseApplications=no
RestartApplications=no
WizardStyle=modern
SetupLogging=yes
[Files]
Source: "{#PayloadDir}\*"; DestDir: "{tmp}\siftwing"; Flags: ignoreversion
[Code]
procedure CurStepChanged(CurStep: TSetupStep);
var ResultCode: Integer;
begin
 if CurStep = ssPostInstall then begin
  WizardForm.StatusLabel.Caption := 'Installing Siftwing and its bundled local search and PDF tools...';
  if not Exec(ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe'),
   '-NoProfile -ExecutionPolicy Bypass -File "' + ExpandConstant('{tmp}\siftwing\Setup-Siftwing.ps1') + '"',
   '', SW_HIDE, ewWaitUntilTerminated, ResultCode) then
   RaiseException('Could not start the Siftwing installer.');
  if ResultCode <> 0 then
   RaiseException('Siftwing installation failed. Close running Siftwing services and run this setup from Windows Explorer. Your existing data is retained.');
 end;
end;
