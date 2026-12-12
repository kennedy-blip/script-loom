export const version='1.0.0-build.61';
export const repo='kennedy-blip/script-loom';
export const tag=`v${version}`;
export const releasePath=`https://github.com/${repo}/releases/download/${tag}`;
export const releaseURL=`${releasePath}/scriptloom.apk`;
const endpoint=`https://api.github.com/repos/${repo}/releases/tags/${tag}`;
export async function nativeBuild() {
  const response=await fetch(endpoint,{signal:AbortSignal.timeout(6000),headers:{Accept:'application/vnd.github+json'}});
  if (!response.ok) return null;
  const release=await response.json();
  const asset=release.assets?.find(item=>item.name==='scriptloom.apk' && item.browser_download_url===releaseURL);
  if (!asset || asset.state!=='uploaded' || !/^sha256:[0-9a-f]{64}$/i.test(asset.digest) || !asset.size) return null;
  return {size:asset.size,sha256:asset.digest.slice(7),prerelease:!!release.prerelease};
}
