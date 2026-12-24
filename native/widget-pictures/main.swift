import SwiftUI
import WidgetKit
import UIKit
func iso(_ m: Double) -> String { let w = ISO8601DateFormatter(); w.formatOptions = [.withInternetDateTime,.withFractionalSeconds]; return w.string(from: Date().addingTimeInterval(m*60)) }
func car(_ id: String,_ west: Bool,_ p: String) -> Status.Car { .init(id:id,direction: west ? "Westbound":"Eastbound",place:p,waiting:false) }
let cars=[car("2327",true,"27th St"),car("2332",false,"8th St"),car("2337",true,"Front St"),car("2324",false,"34th St / Zoo"),car("2321",false,"Frankford Av")]
func st(_ n: Int,_ stop: Status.Stop?, ago: Double = 0, best: String? = nil) -> Status { Status(updatedAt: iso(-ago), pccCount:n, vehicles:Array(cars.prefix(n)), stop:stop, bestTime:best) }
let broad=Status.Stop(name:"Broad St",west:.init(at:nil,next:[.init(id:"2337",minutes:9,waiting:false)]),east:.init(at:nil,next:[.init(id:"2324",minutes:22,waiting:false)]))
let hard=Status.Stop(name:"Frankford-Delaware",west:.init(at:"49th St",next:[.init(id:"2337",minutes:0.2,waiting:false)]),east:.init(at:nil,next:[.init(id:"2324",minutes:30,waiting:true)]))
let gone=Status.Stop(name:"Westmoreland",west:.init(at:nil,next:[.init(id:"2337",minutes:-4,waiting:false)]),east:.init(at:nil,next:[.init(id:"2324",minutes:104,waiting:false)]))
let E: [(String, TrolleyEntry)]=[("stop",.init(date:Date(),status:st(4,broad))),("where",.init(date:Date(),status:st(3,nil))),("where5",.init(date:Date(),status:st(5,nil))),("hard",.init(date:Date(),status:st(1,hard))),("gone",.init(date:Date(),status:st(2,gone))),("zero",.init(date:Date(),status:st(0,broad,best:"Weekdays, 7am to 4pm"))),("old",.init(date:Date(),status:st(4,broad,ago:55))),("down",.init(date:Date(),status:nil))]
@MainActor func save(_ v: some View,_ name: String) { let r=ImageRenderer(content:v); r.scale=3; if let d=r.uiImage?.pngData() { try! d.write(to: URL(fileURLWithPath: CommandLine.arguments[1]+"/"+name+".png")) } else { print("no image",name) } }
MainActor.assumeIsolated {
  print("trolley", UIImage(named:"Trolley") as Any)
  for (n,e) in E {
    for (tag,w,h) in [("pro",364.0,170.0),("se",321.0,148.0),("max",364.0*1.05,176.0)] where tag != "max" || n=="stop" {
      let bg = { (s: CGSize) in Street(far: CountScene.far(s.height), unit: CountScene.trolleyHeight(s.height)/104).frame(width:s.width,height:s.height) }
      save(ZStack{ bg(CGSize(width:h,height:h)); CountScene(entry:e,side:h,ink:Paint.ink)}.frame(width:h,height:h).clipShape(RoundedRectangle(cornerRadius:24)).environment(\.widgetRenderingMode,.fullColor),"small-\(n)-\(tag)")
      save(ZStack{ bg(CGSize(width:w,height:h)); MediumWidget(entry:e).frame(width:w,height:h)}.frame(width:w,height:h).clipShape(RoundedRectangle(cornerRadius:24)).environment(\.widgetRenderingMode,.fullColor),"medium-\(n)-\(tag)")
    }
    save(ZStack{Color(red:0.2,green:0.25,blue:0.4); LockCircle(entry:e).clipShape(Circle()).foregroundStyle(.white)}.frame(width:76,height:76),"circle-\(n)")
    save(ZStack{Color(red:0.2,green:0.25,blue:0.4); LockRectangle(entry:e).padding(4).foregroundStyle(.white)}.frame(width:172,height:76),"rect-\(n)")
  }
}
