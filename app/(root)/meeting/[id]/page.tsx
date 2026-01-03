"use client";

import { useUser } from "@clerk/nextjs";
import { StreamCall, StreamTheme, useStreamVideoClient } from "@stream-io/video-react-sdk";
import { use, useState, useEffect } from "react";

import { Loader } from "@/components/loader";
import { MeetingRoom } from "@/components/meeting-room";

type MeetingIdPageProps = {
  params: Promise<{
    id: string;
  }>;
};

const MeetingIdPage = ({ params }: MeetingIdPageProps) => {
  const [isSetupComplete, setIsSetupComplete] = useState(true);
  const { user, isLoaded } = useUser();
  const { id } = use(params);
  
  const client = useStreamVideoClient();
  const [call, setCall] = useState<any>(null); // Use any for Call because of import issues occasionally, or import type

  useEffect(() => {
    if (!client || !user) return;
    
    // Create call instance immediately
    const myCall = client.call("default", id);
    setCall(myCall);

    const joinCall = async () => {
      try {
        await myCall.join({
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

        // Enable media
        try {
           await myCall.camera.enable();
           await myCall.microphone.enable();
        } catch (mediaError) {
           console.warn("Failed to enable media:", mediaError);
        }
      } catch (error) {
        console.error("Failed to join call:", error);
      }
    };
    
    joinCall();
  }, [client, user, id]);

  if (!isLoaded || !call) return <Loader />;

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
