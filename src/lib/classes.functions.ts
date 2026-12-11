import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

// Every handler loads the server-only module lazily so it never reaches the browser bundle.
const server = () => import("@/lib/classes.server");

const token = z.string().max(200);
const studentId = z.uuid();
const photo = z.string().max(200_000);

export const studentLoginFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ mobile: z.string().max(20), password: z.string().max(200) }))
  .handler(async ({ data }) => (await server()).studentLogin(data));

export const adminLoginFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ id: z.string().max(100), password: z.string().max(200) }))
  .handler(async ({ data }) => (await server()).adminLogin(data));

export const logoutFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token }))
  .handler(async ({ data }) => (await server()).logout(data));

export const studentDashboardFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token }))
  .handler(async ({ data }) => (await server()).studentDashboard(data));

export const adminOverviewFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token }))
  .handler(async ({ data }) => (await server()).adminOverview(data));

export const adminStudentFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, studentId }))
  .handler(async ({ data }) => (await server()).adminStudent(data));

export const adminAddStudentFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      token,
      name: z.string().max(100),
      mobile: z.string().max(20),
      parentMobile: z.string().max(20),
      studentClass: z.string().max(10),
      password: z.string().max(200),
      photo: photo.nullable(),
    }),
  )
  .handler(async ({ data }) => (await server()).adminAddStudent(data));

export const adminUpdatePhotoFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, studentId, photo }))
  .handler(async ({ data }) => (await server()).adminUpdatePhoto(data));

export const adminGetAttendanceFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, date: z.string().max(10) }))
  .handler(async ({ data }) => (await server()).adminGetAttendance(data));

export const adminSaveAttendanceFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      token,
      date: z.string().max(10),
      records: z.array(z.object({ studentId, present: z.boolean() })).max(1000),
    }),
  )
  .handler(async ({ data }) => (await server()).adminSaveAttendance(data));

export const adminSetFeeFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, studentId, tappa: z.number(), paid: z.boolean(), mode: z.string().max(10) }))
  .handler(async ({ data }) => (await server()).adminSetFee(data));

export const adminSaveMarksFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      token,
      studentId,
      subject: z.string().max(20),
      testName: z.string().max(100),
      marks: z.number(),
      outOf: z.number(),
    }),
  )
  .handler(async ({ data }) => (await server()).adminSaveMarks(data));

export const leaderboardFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ top: z.number().int().min(1).max(10).optional() }))
  .handler(async ({ data }) => (await server()).leaderboard(data));

export const adminRecordsFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, from: z.string().max(10), to: z.string().max(10) }))
  .handler(async ({ data }) => (await server()).adminRecords(data));

export const adminSetPasswordFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, studentId, password: z.string().max(200) }))
  .handler(async ({ data }) => (await server()).adminSetPassword(data));

export const adminSetActiveFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, studentId, active: z.boolean() }))
  .handler(async ({ data }) => (await server()).adminSetActive(data));

export const adminDeleteStudentFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, studentId }))
  .handler(async ({ data }) => (await server()).adminDeleteStudent(data));

export const siteInfoFn = createServerFn({ method: "POST" }).handler(async () => (await server()).siteInfo());

export const adminSaveContactFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, number: z.string().max(20) }))
  .handler(async ({ data }) => (await server()).adminSaveContact(data));

export const requestOtpFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ mobile: z.string().max(20) }))
  .handler(async ({ data }) => (await server()).requestOtp(data));

export const resetPasswordFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ mobile: z.string().max(20), code: z.string().max(10), password: z.string().max(200) }))
  .handler(async ({ data }) => (await server()).resetPassword(data));

export const listVideosFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, role: z.enum(["student", "admin"]) }))
  .handler(async ({ data }) => (await server()).listVideos(data));

export const adminVideoUploadFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, fileName: z.string().max(200) }))
  .handler(async ({ data }) => (await server()).adminVideoUpload(data));

export const adminAddVideoFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, title: z.string().max(200), path: z.string().max(60).nullable(), url: z.string().max(600).nullable() }))
  .handler(async ({ data }) => (await server()).adminAddVideo(data));

export const adminDeleteVideoFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ token, videoId: z.uuid() }))
  .handler(async ({ data }) => (await server()).adminDeleteVideo(data));
