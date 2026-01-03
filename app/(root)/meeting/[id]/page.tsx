"use client";

import { useUser } from "@clerk/nextjs";
import { StreamCall, StreamTheme } from "@stream-io/video-react-sdk";
import { use, useState, useEffect } from "react";

import { Loader } from "@/components/loader";
import { MeetingRoom } from "@/components/meeting-room";
import { MeetingSetup } from "@/components/meeting-setup";
import { useGetCallById } from "@/hooks/use-get-call-by-id";

type MeetingIdPageProps = {
  params: Promise<{
    id: string;
  }>;
};

const MeetingIdPage = ({ params }: MeetingIdPageProps) => {
  // Set to true immediately to bypass setup screen
  const [isSetupComplete, setIsSetupComplete] = useState(true);
  const { user, isLoaded } = useUser();
  const { id } = use(params);

  const { call, isCallLoading } = useGetCallById(id);

  useEffect(() => {
    if (!isLoaded || isCallLoading || !call) return;

    const joinCall = async () => {
      try {
        // join call if not already joined
        // checking for joined state might be complex on init, but join() is generally idempotent or throws if already joined
        await call.join({
           create: true,
           data: {
              settings_override: {
                 waiting_room: {
                    enabled: true,
                    join_policy: "request_to_join",
                 },
              } as any,
           },
        });

        // Enable camera and microphone by default
        try {
           await call.camera.enable();
           await call.microphone.enable();
        } catch (mediaError) {
           console.warn("Failed to enable media devices automatically:", mediaError);
        }
        
      } catch (error) {
        console.error("Failed to join call automatically:", error);
      }
    };

    joinCall();
  }, [call, isLoaded, isCallLoading]);

  if (!isLoaded || isCallLoading) return <Loader />;

  return (
    <main className="h-screen w-full">
      <StreamCall call={call}>
        <StreamTheme>
            <MeetingRoom />
        </StreamTheme>
      </StreamCall>
    </main>
  );
};

export default MeetingIdPage;
