/*
 * Copyright @ 2018-present 8x8, Inc.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

package org.jitsi.meet.sdk;

import android.app.Activity;
import android.content.Intent;

import com.facebook.react.ReactHost;
import com.facebook.react.modules.core.PermissionListener;

import org.jitsi.meet.sdk.log.JitsiMeetLogger;

import java.util.ArrayDeque;

/**
 * Helper class to encapsulate the work which needs to be done on
 * {@link Activity} lifecycle methods in order for the React side to be aware of
 * it.
 */
public class JitsiMeetActivityDelegate {
    // All permission state is confined to the Activity UI thread. RN and the
    // foreground service must not open competing dialogs or overwrite listeners.
    private static final ArrayDeque<PermissionRequest> permissionRequests = new ArrayDeque<>();
    private static PermissionRequest activePermissionRequest;
    private static int nextPermissionRequestCode = 0x6000;

    private static class PermissionRequest {
        final Activity activity;
        final String[] permissions;
        final int callerCode;
        final int platformCode;
        final PermissionListener listener;

        PermissionRequest(Activity activity, String[] permissions, int callerCode, PermissionListener listener) {
            this.activity = activity;
            this.permissions = permissions.clone();
            this.callerCode = callerCode;
            this.listener = listener;
            this.platformCode = nextPermissionRequestCode++;
            if (nextPermissionRequestCode > 0x7fff) {
                nextPermissionRequestCode = 0x6000;
            }
        }
    }

    /**
     * Cached back-button handler reused across {@code onHostResume} calls so we
     * don't allocate a new one every time the Activity is resumed. The handler
     * holds the Activity weakly, so caching it here does not leak it.
     */
    private static DefaultHardwareBackBtnHandlerImpl backBtnHandler;

    /**
     * Tells whether or not the permissions request is currently in progress.
     *
     * @return {@code true} if the permissions are being requested or {@code false} otherwise.
     */
    static boolean arePermissionsBeingRequested() {
        return activePermissionRequest != null || !permissionRequests.isEmpty();
    }

    /**
     * {@link Activity} lifecycle method which should be called from
     * {@code Activity#onActivityResult} so we are notified about results of external intents
     * started/finished.
     *
     * @param activity {@code Activity} activity from where the result comes from.
     * @param requestCode {@code int} code of the request.
     * @param resultCode {@code int} code of the result.
     * @param data {@code Intent} the intent of the activity.
     */
    public static void onActivityResult(
            Activity activity,
            int requestCode,
            int resultCode,
            Intent data) {
        ReactHost reactHost = ReactHostHolder.getReactHost();

        if (reactHost != null) {
            reactHost.onActivityResult(activity, requestCode, resultCode, data);
        }
    }

    /**
     * {@link Activity} lifecycle method which should be called from
     * {@link Activity#onBackPressed} so we can do the required internal
     * processing.
     *
     * @return {@code true} if the back-press was processed; {@code false},
     * otherwise. If {@code false}, the application should call the
     * {@code super}'s implementation.
     */
    public static void onBackPressed() {
        ReactHost reactHost = ReactHostHolder.getReactHost();

        if (reactHost != null) {
            reactHost.onBackPressed();
        }
    }

    /**
     * {@link Activity} lifecycle method which should be called from
     * {@code Activity#onDestroy} so we can do the required internal
     * processing.
     *
     * @param activity {@code Activity} being destroyed.
     */
    public static void onHostDestroy(Activity activity) {
        // Do not retain the destroyed Activity or send its queued dialogs to a
        // replacement Activity. Its React host is being destroyed as well.
        permissionRequests.removeIf(request -> request.activity == activity);
        if (activePermissionRequest != null && activePermissionRequest.activity == activity) {
            activePermissionRequest = null;
        }
        requestNextPermission();

        ReactHost reactHost = ReactHostHolder.getReactHost();

        if (reactHost != null) {
            reactHost.onHostDestroy(activity);
        }
    }

    /**
     * {@link Activity} lifecycle method which should be called from
     * {@code Activity#onPause} so we can do the required internal processing.
     *
     * @param activity {@code Activity} being paused.
     */
    public static void onHostPause(Activity activity) {
        ReactHost reactHost = ReactHostHolder.getReactHost();

        if (reactHost != null) {
            try {
                reactHost.onHostPause(activity);
            } catch (AssertionError e) {
                // There seems to be a problem in RN when resuming an Activity when
                // rotation is involved and the planets align. There doesn't seem to
                // be a proper solution, but since the activity is going away anyway,
                // we'll YOLO-ignore the exception and hope fo the best.
                // Ref: https://github.com/facebook/react-native/search?q=Pausing+an+activity+that+is+not+the+current+activity%2C+this+is+incorrect%21&type=issues
                JitsiMeetLogger.e(e, "Error running onHostPause, ignoring");
            }
        }
    }

    /**
     * {@link Activity} lifecycle method which should be called from
     * {@code Activity#onResume} so we can do the required internal processing.
     *
     * @param activity {@code Activity} being resumed.
     */
    public static void onHostResume(Activity activity) {
        ReactHost reactHost = ReactHostHolder.getReactHost();

        if (reactHost != null) {
            if (backBtnHandler == null || backBtnHandler.getActivity() != activity) {
                backBtnHandler = new DefaultHardwareBackBtnHandlerImpl(activity);
            }
            reactHost.onHostResume(activity, backBtnHandler);
        }
    }

    /**
     * {@link Activity} lifecycle method which should be called from
     * {@code Activity#onNewIntent} so we can do the required internal
     * processing. Note that this is only needed if the activity's "launchMode"
     * was set to "singleTask". This is required for deep linking to work once
     * the application is already running.
     *
     * @param intent {@code Intent} instance which was received.
     */
    public static void onNewIntent(Intent intent) {
        ReactHost reactHost = ReactHostHolder.getReactHost();

        if (reactHost != null) {
            reactHost.onNewIntent(intent);
        }
    }

    public static void onRequestPermissionsResult(
            final int requestCode, final String[] permissions, final int[] grantResults) {
        PermissionRequest request = activePermissionRequest;

        if (request == null || request.platformCode != requestCode) {
            return;
        }

        try {
            // Restore the caller's code (RN and native callers can use the same
            // code). RN's boolean reports whether *all* its callbacks are done,
            // not whether this individual platform request has completed.
            request.listener.onRequestPermissionsResult(request.callerCode, permissions, grantResults);
        } finally {
            // A listener can reenter the bridge; never clear a newer request.
            if (activePermissionRequest == request) {
                activePermissionRequest = null;
            }
            requestNextPermission();
        }
    }

    public static void requestPermissions(Activity activity, String[] permissions, int requestCode, PermissionListener listener) {
        activity.runOnUiThread(() -> {
            if (activity.isDestroyed()) {
                return;
            }
            permissionRequests.add(new PermissionRequest(activity, permissions, requestCode, listener));
            requestNextPermission();
        });
    }

    private static void requestNextPermission() {
        if (activePermissionRequest != null) {
            return;
        }

        PermissionRequest request;
        while ((request = permissionRequests.poll()) != null) {
            if (request.activity.isDestroyed()) {
                continue;
            }
            activePermissionRequest = request;
            try {
                request.activity.requestPermissions(request.permissions, request.platformCode);
            } catch (Exception e) {
                JitsiMeetLogger.e(e, "Error requesting permissions");
                onRequestPermissionsResult(request.platformCode, request.permissions, new int[0]);
            }
            return;
        }
    }
}
