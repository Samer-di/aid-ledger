import { faImage } from "@fortawesome/free-regular-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import Image from "next/image";

const Photograph = () => {
  return (
    <div className="w-full grid grid-rows-[100px_auto]">
      <div className="w-full flex items-center justify-center">
        <h2 className="text-2xl font-bold text-black">
          <FontAwesomeIcon icon={faImage} className="text-3xl text-[#1B4195]" />
          &nbsp;Program Moments
        </h2>
      </div>
      <div className="w-full flex flex-col gap-8 md:flex-row  md:gap-5 justify-center flex-wrap">
        <div className="w-full md:w-[23%] lg:w-[47%] h-auto flex items-center justify-center">
          <Image
            src={"/knowLedge1.jpg"}
            width={300}
            height={450}
            alt="knowLedge Moment"
            className="w-[90%] h-auto rounded-4xl shadow-2xl md:w-full lg:w-[90%]"
            loading="lazy"
          />
        </div>
        <div className="w-full md:w-[23%] lg:w-[47%] h-auto flex items-center justify-center">
          <Image
            src={"/knowLedge2.jpg"}
            width={300}
            height={450}
            alt="knowLedge Moment"
            className="w-[90%] h-auto rounded-4xl shadow-2xl md:w-full lg:w-[90%]"
            loading="lazy"
          />
        </div>
        <div className="w-full md:w-[23%] lg:w-[47%] h-auto flex items-center justify-center">
          <Image
            src={"/knowLedge3.jpg"}
            width={300}
            height={450}
            alt="knowLedge Moment"
            className="w-[90%] h-auto rounded-4xl shadow-2xl md:w-full lg:w-[90%]"
            loading="lazy"
          />
        </div>
        <div className="w-full md:w-[23%] lg:w-[47%] h-auto flex items-center justify-center">
          <Image
            src={"/knowLedge4.jpg"}
            width={300}
            height={450}
            alt="knowLedge Moment"
            className="w-[90%] h-auto rounded-4xl shadow-2xl md:w-full lg:w-[90%]"
            loading="lazy"
          />
        </div>
      </div>
    </div>
  );
};

export default Photograph;
