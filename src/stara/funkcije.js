var dnevi=new Array("nedelja","ponedeljek","torek","sreda","&#269;etrtek","petek","sobota");
function pisido(dd,mm,ll,tx){
var zdaj=new Date();
var tedaj=new Date(ll,mm-1,dd,23,59,59);
if (zdaj.getTime()<=tedaj.getTime())
 {document.write("<li>"+dnevi[tedaj.getDay()]+", "+dd+"."+mm+"."+ll
 +tx+"<br/><br/></li>");}
};
function pisixx(dd,mm,ll,tx){
var zdaj=new Date();
var tedaj=new Date(ll,mm-1,dd,23,59,59);
if (zdaj.getTime()<=tedaj.getTime())
 {document.write(tx);}
};
function danes(){
zdaj=new Date();
document.write("Danes je "+dnevi[zdaj.getDay()]+", ");
document.write(zdaj.getDate()+"."+(zdaj.getMonth()+1)+"."+zdaj.getFullYear()+".<br/>");
};
