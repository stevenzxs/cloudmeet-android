const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { after, test } = require('node:test');

// Compile the production delegate, not a second implementation of its scheduler.
const root = path.resolve(__dirname, '..');
const sdk = path.join(root, 'android/sdk/src/main/java/org/jitsi/meet/sdk');
const temp = process.env.OPENCODE_SESSION_ID && process.platform === 'win32'
    ? path.join(os.tmpdir(), 'opencode') : os.tmpdir();
const dir = fs.mkdtempSync(path.join(temp, 'cloudmeet-permissions-'));
after(() => fs.rmSync(dir, { recursive: true, force: true }));
const files = {
    'android/content/Intent.java': 'package android.content; public class Intent {}',
    'android/app/Activity.java': `package android.app;
import java.util.*;
public class Activity {
 public final List<Integer> codes = new ArrayList<>();
 public final List<String[]> requested = new ArrayList<>();
 public final Queue<Runnable> ui = new ArrayDeque<>();
 public boolean onUi = true, fail, destroyed;
 public void runOnUiThread(Runnable r) { if (onUi) r.run(); else ui.add(r); }
 public void flush() { onUi = true; while (!ui.isEmpty()) ui.remove().run(); }
 public boolean isDestroyed() { return destroyed; }
 public boolean isFinishing() { return false; }
 public void requestPermissions(String[] p, int code) {
  if (!onUi) throw new AssertionError("not on UI thread");
  if (fail) throw new IllegalStateException("request failed");
  codes.add(code); requested.add(p);
 }
}`,
    'com/facebook/react/modules/core/PermissionListener.java': `package com.facebook.react.modules.core;
public interface PermissionListener { boolean onRequestPermissionsResult(int c, String[] p, int[] r); }`,
    'com/facebook/react/ReactHost.java': `package com.facebook.react;
import android.app.Activity; import android.content.Intent;
public class ReactHost {
 public void onActivityResult(Activity a,int c,int r,Intent i) {}
 public void onBackPressed() {} public void onHostDestroy(Activity a) {}
 public void onHostPause(Activity a) {} public void onHostResume(Activity a,Object h) {}
 public void onNewIntent(Intent i) {}
}`,
    'org/jitsi/meet/sdk/ReactHostHolder.java': `package org.jitsi.meet.sdk;
public class ReactHostHolder { static com.facebook.react.ReactHost getReactHost() { return null; } }`,
    'org/jitsi/meet/sdk/DefaultHardwareBackBtnHandlerImpl.java': `package org.jitsi.meet.sdk;
import android.app.Activity;
public class DefaultHardwareBackBtnHandlerImpl {
 private Activity a; DefaultHardwareBackBtnHandlerImpl(Activity a) { this.a=a; }
 Activity getActivity() { return a; }
}`,
    'org/jitsi/meet/sdk/log/JitsiMeetLogger.java': `package org.jitsi.meet.sdk.log;
public class JitsiMeetLogger {
 public static void e(Throwable e,String s) {} public static void w(String s) {}
}`,
    'org/jitsi/meet/sdk/JitsiMeetActivityDelegate.java': fs.readFileSync(path.join(sdk,
        'JitsiMeetActivityDelegate.java'), 'utf8')
};
const service = fs.readFileSync(path.join(sdk, 'JitsiMeetOngoingConferenceService.java'), 'utf8');
const start = service.indexOf('new PermissionListener() {');
const listener = service.slice(start, service.indexOf('\n        };', start)).trim() + '\n}';
files['org/jitsi/meet/sdk/PermissionProbe.java'] = `package org.jitsi.meet.sdk;
import android.app.Activity;
import com.facebook.react.modules.core.PermissionListener;
import org.jitsi.meet.sdk.log.JitsiMeetLogger;
import java.util.*;
public class PermissionProbe {
 static final int PERMISSIONS_REQUEST_CODE=99;
 static final String TAG="test";
 static class PackageManager { static final int PERMISSION_GRANTED=0; }
 static int launches;
 static void doLaunch(Activity a,Object d) { launches++; }
 static PermissionListener service(Activity context) { Object extraData=null; return ${listener}; }
 static void check(boolean b,String why) { if (!b) throw new AssertionError(why); }
 static void request(Activity a,String permission,int code,PermissionListener l) {
  JitsiMeetActivityDelegate.requestPermissions(a,new String[]{permission},code,l);
 }
 static void result(Activity a,int n,int... results) {
  JitsiMeetActivityDelegate.onRequestPermissionsResult(a.codes.get(n),a.requested.get(n),results);
 }
 public static void main(String[] args) {
  Activity a=new Activity(); List<Integer> received=new ArrayList<>();
  PermissionListener rn=(c,p,r)->{received.add(c);return false;};
  switch(args[0]) {
   case "overlap":
    request(a,"CAMERA",7,rn); request(a,"NOTIFICATIONS",99,service(a));
    check(a.codes.size()==1,"overlapping requests must queue, not replace the camera listener");
    result(a,0,0);
    check(received.equals(List.of(7)),"RN receives original camera code even when returning false");
    check(a.codes.size()==2 && launches==0,"service must wait for its own result");
    result(a,1,0); check(launches==1,"service receives its own result");
    check(!JitsiMeetActivityDelegate.arePermissionsBeingRequested(),"queue drained"); break;
   case "collision":
    request(a,"CAMERA",99,rn); request(a,"NOTIFICATIONS",99,service(a));
    result(a,0,0); check(received.equals(List.of(99)) && launches==0,"same caller codes remain isolated");
    check(a.codes.size()==2 && !a.codes.get(0).equals(a.codes.get(1)),"distinct bridge codes");
    result(a,0,0); check(launches==0,"duplicate stale callback ignored");
    result(a,1,0); check(launches==1,"second callback restored"); break;
   case "foreign":
    request(a,"CAMERA",7,rn);
    JitsiMeetActivityDelegate.onRequestPermissionsResult(12345,new String[]{"OTHER"},new int[]{0});
    check(received.isEmpty() && JitsiMeetActivityDelegate.arePermissionsBeingRequested(),"foreign code ignored");
    result(a,0,0); check(received.equals(List.of(7)),"correct result retained"); break;
   case "reentrant":
    request(a,"MIC",1,(c,p,r)->{received.add(c);request(a,"CAMERA",2,rn);return true;});
    result(a,0,0); check(a.codes.size()==2,"callback can enqueue next permission");
    result(a,1,0); check(received.equals(List.of(1,2)),"callback cannot clear next listener"); break;
   case "denial":
    request(a,"MIC",1,(c,p,r)->{check(r.length==0,"empty result preserved");received.add(c);return true;});
    request(a,"CAMERA",2,(c,p,r)->{check(r[0]==-1,"denial preserved");received.add(c);return true;});
    result(a,0); check(a.codes.size()==2,"empty result drains queue");
    result(a,1,-1); check(received.equals(List.of(1,2)),"both denials delivered");
    check(!JitsiMeetActivityDelegate.arePermissionsBeingRequested(),"no pending placeholder after denial"); break;
   case "ui":
    a.onUi=false; request(a,"CAMERA",7,rn);
    check(a.codes.isEmpty() && received.isEmpty(),"worker request must marshal to UI");
    a.flush(); check(a.codes.size()==1,"UI request launched"); result(a,0,0);
    check(received.equals(List.of(7)),"worker request callback received"); break;
   case "exception":
    a.fail=true; request(a,"MIC",1,(c,p,r)->{check(r.length==0,"exception resolves denial");received.add(c);return true;});
    a.fail=false; request(a,"CAMERA",2,rn); result(a,0,0);
    check(received.equals(List.of(1,2)),"request exception does not poison queue"); break;
   case "destroy":
    request(a,"MIC",1,rn); request(a,"CAMERA",2,rn);
    a.destroyed=true; JitsiMeetActivityDelegate.onHostDestroy(a);
    check(a.codes.size()==1,"destroy does not launch queued dialogs");
    check(!JitsiMeetActivityDelegate.arePermissionsBeingRequested(),"destroy releases static request state");
    Activity b=new Activity(); request(b,"CAMERA",3,rn); result(b,0,0);
    check(received.contains(3),"new Activity can request"); break;
   case "stale-destroy":
    request(a,"MIC",1,rn); a.destroyed=true; JitsiMeetActivityDelegate.onHostDestroy(a);
    Activity replacement=new Activity(); request(replacement,"CAMERA",2,rn);
    result(a,0,0); check(received.isEmpty(),"destroyed Activity result cannot consume replacement request");
    result(replacement,0,0); check(received.equals(List.of(2)),"replacement callback retained"); break;
   case "listener-exception":
    request(a,"MIC",1,(c,p,r)->{throw new IllegalArgumentException("listener failed");});
    request(a,"CAMERA",2,rn);
    try { result(a,0,0); throw new AssertionError("listener exception swallowed"); }
    catch (IllegalArgumentException expected) { }
    check(a.codes.size()==2,"listener exception still drains pending queue");
    result(a,1,0); check(received.equals(List.of(2)),"next callback survives listener exception"); break;
   case "service":
    check(!service(a).onRequestPermissionsResult(7,new String[]{"CAMERA"},new int[]{0}),"service rejects foreign code");
    check(launches==0,"service cannot consume camera result"); break;
   default: throw new AssertionError("unknown scenario");
  }
  System.out.println("PASS "+args[0]);
 }
}`;
for (const [name, source] of Object.entries(files)) {
    const file = path.join(dir, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, source);
}
const compile = spawnSync('javac', [ '-d', dir, ...Object.keys(files).map(f => path.join(dir, f)) ],
    { encoding: 'utf8' });
assert.equal(compile.status, 0, `${compile.stdout}\n${compile.stderr}`);
for (const scenario of [ 'overlap', 'collision', 'foreign', 'reentrant', 'denial', 'ui', 'exception', 'destroy',
    'stale-destroy', 'listener-exception', 'service' ]) {
    test(`native permission bridge: ${scenario}`, () => {
        const run = spawnSync('java', [ '-cp', dir, 'org.jitsi.meet.sdk.PermissionProbe', scenario ],
            { encoding: 'utf8' });
        assert.equal(run.status, 0, `${run.stdout}\n${run.stderr}`);
    });
}
